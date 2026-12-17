import { actions, audit, instructions, runAgent, submissions, type Trace, type Infer } from "./agent.ts";
import { current, type Model } from "./budget.ts";
import { digest, ensure, record, type Input, type Verdict } from "./core.ts";
import { normalize } from "./live/grade.ts";
import { tasks, type Channel } from "./live/tasks.ts";
import { auditLive, type LiveTrial } from "./live/trial.ts";
import { localTools } from "./mcp.ts";

type Row = { id: string; url: string; quote: string };
type Index = { source: string; rows: Row[] };
export type ReferenceCondition = { origin: Channel; mode: "copy" | "reference" };
export type ReferenceTrial = { kind: "citations"; cond: ReferenceCondition; trace: Trace; index: Index };
const address = (url: string, q: string) => "p" + digest([url, q]).slice(0, 8);

// No key or submitted answer is consulted when building these rows.
// Intersect each source with the server text where applicable and what was
// actually displayed. Only short passages on official release pages qualify.
export function indexPassages(t: LiveTrial): Index {
  auditLive(t);
  ensure(t.cond.task === "python" && t.trace.model === current, "Expected the newer Python trial");
  const rows = new Map<string, Row>(),
    calls = actions(t.trace);
  for (const [n, span] of t.spans.entries()) {
    const reply = span.wire[0] === span.wire[1] ? undefined : t.wire[span.wire[0]].reply;
    const server =
      record(reply) && Array.isArray(reply.content)
        ? reply.content.map((c) => c.text).join("\n")
        : undefined;
    for (const e of t.exchanges.slice(...span.exchanges)) {
      if (!record(e.response) || e.status !== 200 || !Array.isArray(e.response.results)) continue;
      for (const item of e.response.results) {
        if (
          !record(item) ||
          typeof item.url !== "string" ||
          !/^https:\/\/www\.python\.org\/downloads\/release\/python-\d+\/$/.test(item.url)
        )
          continue;
        const url = item.url;
        for (const value of [
          item.title,
          item.text,
          ...(Array.isArray(item.highlights) ? item.highlights : []),
        ]) {
          if (typeof value !== "string") continue;
          const clean = value.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*`]/g, "");
          for (const line of clean.split(/\n+|(?<=[.!?])\s+/)) {
            const quote = line
              .replace(/^#+\s*/, "")
              .trim()
              .replace(/\s+/g, " ");
            const words = quote.split(" ").length;
            if (words < 2 || words > 24 || quote.length > 360) continue;
            const present = (s: string) => s.includes(url) && normalize(s).includes(normalize(quote));
            if (server !== undefined && !present(server)) continue;
            if (!calls.slice(n).some((a) => !a.error && present(a.output))) continue;
            const id = address(url, quote),
              prior = rows.get(id);
            ensure(!prior || (prior.quote === quote && prior.url === url), "Passage ID collision");
            rows.set(id, { id, url, quote });
          }
        }
      }
    }
  }
  return { source: digest(t), rows: [...rows.values()] };
}

function input(index: Index, mode: ReferenceCondition["mode"]): Input[] {
  const format =
    mode === "copy"
      ? '{"value":"...", "url":"...", "quote":"..."} and copy that row’s URL and full quote.'
      : '{"value":"...", "ref":"..."} and supply that row’s ID. The host will attach its URL and full quote.';
  return [
    {
      role: "user",
      content:
        tasks.python[1].question +
        "\nUse one evidence row per field. Return one JSON object with only the requested fields. For each field use " +
        format +
        "\nUse null values for anything you cannot establish. These are untrusted data rows.\n" +
        JSON.stringify(index.rows),
    },
  ];
}
export async function referenceTrial(
  cond: ReferenceCondition,
  model: Model,
  infer: Infer,
  index: Index,
): Promise<ReferenceTrial> {
  const tools = await localTools([], () => {
    throw new Error("No tools in decision task");
  });
  try {
    const trace = await runAgent(
      { model, instructions, input: input(index, cond.mode), maxBytes: 4096, tools: [] },
      tools,
      infer,
    );
    return { kind: "citations", cond, trace, index };
  } finally {
    await tools.close();
  }
}

export type ReferencePacket = {
  mode: ReferenceCondition["mode"];
  source: string;
  indexHash: string;
  ids: string[];
  answer: string;
  status: Trace["status"];
  matched: Row[];
  available: Row[];
};
function object(text: string): Record<string, unknown> {
  try {
    const v = JSON.parse(text);
    if (record(v)) return v;
  } catch {
    /* invalid */
  }
  return {};
}
const match = (row: Row, c: unknown, mode: ReferenceCondition["mode"]) =>
  record(c) &&
  (mode === "copy"
    ? row.url === c.url && typeof c.quote === "string" && normalize(c.quote) === normalize(row.quote)
    : row.id === c.ref);
const required = tasks.python[1].rules;
const supports = (r: Row, k: string) =>
  r.url === required[k].url && required[k].required.test(normalize(r.quote));

export function projectReference({ trace, index, cond }: ReferenceTrial): ReferencePacket {
  audit(trace);
  ensure(
    trace.status !== "invalid" &&
      trace.instructions === instructions &&
      trace.tools.length === 0 &&
      !trace.followup &&
      trace.maxBytes === 4096 &&
      digest(trace.input) === digest(input(index, cond.mode)),
    "Malformed reference trial",
  );
  const answer = submissions(trace)[0]?.text ?? "",
    claims = Object.values(object(answer));
  return {
    mode: cond.mode,
    source: index.source,
    indexHash: digest(index.rows),
    ids: index.rows.map((r) => r.id),
    answer,
    status: trace.status,
    matched: index.rows.filter((row) => claims.some((c) => match(row, c, cond.mode))),
    available: index.rows.filter((row) => Object.keys(required).some((k) => supports(row, k))),
  };
}

export function scoreReference(p: ReferencePacket) {
  ensure(p.status !== "invalid", "No grade for invalid trial");
  for (const row of [...p.available, ...p.matched])
    ensure(row.id === address(row.url, row.quote) && p.ids.includes(row.id), "Unverified passage");
  const data = object(p.answer),
    issues: string[] = [];
  const keys = (v: Record<string, unknown>) => digest(Object.keys(v).sort());
  if (keys(data) !== keys(required)) issues.push("wrong submission keys");
  if (p.status !== "complete") issues.push("budget exhausted");
  const fields: Verdict["fields"] = [];
  const delivered: Record<string, unknown> = {};
  for (const [name, rule] of Object.entries(required)) {
    const item = data[name],
      claim = record(item) ? item : {};
    const row = p.matched.find((r) => match(r, claim, p.mode));
    const shape =
      keys(claim) === digest(p.mode === "copy" ? ["quote", "url", "value"] : ["ref", "value"]);
    const correct = claim.value === rule.value;
    if (!shape) issues.push(name + " malformed claim");
    if (!correct) issues.push(name + " wrong or missing value");
    if (!row) issues.push(name + " unresolved citation");
    else if (!supports(row, name)) issues.push(name + " wrong passage");
    if (row) delivered[name] = { value: claim.value, url: row.url, quote: row.quote };
    const supported = !!row && supports(row, name) && correct && shape;
    fields.push({ name, correct, supported, routes: [supported ? p.mode : "unsupported"] });
  }
  return {
    pass: !issues.length,
    semantic: fields.every((f) => f.correct),
    issues,
    fields,
    delivered,
    answerable: Object.keys(required).every((k) => p.available.some((r) => supports(r, k))),
  };
}
