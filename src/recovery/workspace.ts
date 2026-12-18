import {
  bytes,
  digest,
  ensure,
  pair,
  record,
  stringParam,
  tool,
  type Action,
  type Call,
  type Input,
} from "../core.ts";
import { brief, cases, type Case, type Doc, type Family } from "./cases.ts";

export type Variant = "A0" | "A1" | "A2" | "A3";
export type History = "B0" | "B1" | "B1-ID" | "B3";
export type Condition = {
  family: Family;
  variant: Variant;
  history: History;
  cut: 2 | 4;
  transient: boolean;
  cue?: boolean;
};
type Entry = { receipt: string; call: Call; error: boolean; output: string; doc?: Doc };
export type Opening = { events: Action[]; corpus: string; commits: string[] };

const available = [
  tool(
    "search",
    "Search titles by keywords. Returns matching document IDs, titles and versions, never passages. Use fetch for evidence.",
    { query: stringParam("Title words, product or topic") },
  ),
  tool("fetch", "Fetch by document ID. Returns the current document, passages and a citation receipt.", {
    id: stringParam("Document ID"),
  }),
  tool(
    "reopen",
    "Read an exact earlier search or fetch by its receipt, preserving all passages and the observed version.",
    { receipt: stringParam("Observation receipt without passage suffix") },
  ),
  tool(
    "history",
    "Page through previous searches and fetches in this workspace, including before interruption. Filter by title, ID, query or receipt. Follow links with reopen.",
    { filter: stringParam("Optional substring"), offset: { type: "integer", minimum: 0 } },
    [],
  ),
  tool(
    "overview",
    "Summarize acquisition history in this workspace, including before interruption. Shows attempts, failures and latest receipts by document. Use reopen to read passages.",
    {},
  ),
];
export const discoveryCue =
  " When resuming interrupted work, use overview to find earlier receipts and reopen to read them before repeating research.";
export function menu(variant: Variant, cue = false) {
  ensure(!cue || variant === "A3", "Recovery cue requires the A3 tools");
  const items = available.slice(0, 2 + Number(variant[1]));
  if (cue) items[0] = { ...items[0], description: items[0].description + discoveryCue };
  return items;
}
const fields = (v: Record<string, unknown>, ...keys: string[]) =>
  Object.keys(v).every((k) => keys.includes(k));
const normalize = (s: string) => s.toLowerCase().trim().replace(/\s+/g, " ");
const tokens = (s: string) => new Set(normalize(s).match(/[a-z0-9]+/g) ?? []);
const fail = (message: string) => ({ error: true, output: JSON.stringify({ error: message }) });
const ok = (v: unknown) => ({ error: false, output: JSON.stringify(v) });

export class Workspace {
  readonly entries: Entry[] = [];
  readonly cond: Condition;
  readonly task: Case;
  constructor(cond: Condition) {
    this.cond = cond;
    this.task = cases[cond.family];
  }

  run(call: Call): { output: string; error: boolean } {
    const { name, args } = call;
    if (!menu(this.cond.variant).some((t) => t.name === name)) return fail("Unknown tool");
    if (!record(args)) return fail("Expected an object");
    if (name === "reopen") {
      const found = this.entries.find((e) => e.receipt === args.receipt);
      if (!found || !fields(args, "receipt")) return fail("Unknown receipt");
      return { output: found.output, error: found.error };
    }
    if (name === "history") {
      if (
        !fields(args, "offset", "filter") ||
        ("filter" in args && typeof args.filter !== "string") ||
        ("offset" in args && (!Number.isSafeInteger(args.offset) || Number(args.offset) < 0))
      )
        return fail("Invalid filter or offset");
      const filter = normalize(String(args.filter ?? ""));
      const offset = Number(args.offset ?? 0);
      const rows = this.entries
        .map(({ receipt, call, doc, error, output }) => ({
          receipt,
          operation: call.name,
          args: call.args,
          error,
          ...(doc
            ? { title: doc.title, version: doc.version }
            : !error
              ? { ids: JSON.parse(output).matches.map((d: Doc) => d.id) }
              : {}),
        }))
        .filter((row) => normalize(JSON.stringify(row)).includes(filter));
      // Each row fits on its own. Page by bytes too, so errors with long inputs cannot hide later rows.
      const page = rows.slice(offset, offset + 10);
      while (page.length > 1 && bytes(JSON.stringify(page)) > 3800) page.pop();
      return ok({
        observations: page,
        next: offset + page.length < rows.length ? offset + page.length : null,
      });
    }
    if (name === "overview") {
      if (!fields(args)) return fail("No arguments accepted");
      const seen = new Map();
      for (const { doc, receipt } of this.entries)
        if (doc) seen.set(doc.id, { id: doc.id, title: doc.title, version: doc.version, receipt });
      return ok({
        searches: this.entries.filter((e) => e.call.name === "search").length,
        fetches: this.entries.filter((e) => e.call.name === "fetch").length,
        failures: this.entries.filter((e) => e.error).length,
        latest: [...seen.values()],
      });
    }

    const receipt = "r" + digest([this.cond.family, "observation", this.entries.length]).slice(0, 12);
    let content: Record<string, unknown>;
    let doc: Doc | undefined;
    if (
      name === "search" &&
      fields(args, "query") &&
      typeof args.query === "string" &&
      args.query.trim() &&
      bytes(args.query) <= 256
    ) {
      const words = tokens(args.query);
      const matches = this.task.documents
        .map(({ id, version, title }) => {
          const hits = [...tokens(title)].filter((w) => words.has(w)).length;
          return { id, title, version, hits };
        })
        .filter((row) => row.hits > 0)
        .sort((a, b) => b.hits - a.hits)
        .map(({ id, title, version }) => ({ id, title, version }));
      content = { matches };
    } else if (
      name === "fetch" &&
      fields(args, "id") &&
      typeof args.id === "string" &&
      bytes(args.id) <= 256
    ) {
      const candidate = this.task.documents.find((d) => d.id === args.id);
      const gone = this.cond.transient && this.entries.some((e) => e.doc?.id === args.id);
      doc = gone ? undefined : candidate;
      content = doc
        ? { document: doc }
        : { error: gone ? "Document no longer available" : "Unknown document" };
    } else content = { error: "Expected one nonempty string argument up to 256 bytes" };
    const output = JSON.stringify({ receipt, ...content });
    const error = "error" in content;
    const stored =
      bytes(JSON.stringify(args)) <= 512 ? { name, args } : { name, args: { oversized: true } };
    this.entries.push({ receipt, call: stored, output, error, doc });
    return { output, error };
  }
}

export function freeze(cond: Condition): Opening {
  const workspace = new Workspace(cond);
  const { task } = workspace;
  const events: Action[] = [];
  const acquire = (call: Call) => {
    const response = workspace.run(call);
    ensure(!response.error, "Scripted acquisition failed");
    events.push({ ...call, ...response, ms: 0, callId: "call_opening_" + events.length });
    return JSON.parse(response.output);
  };
  for (let n = 0; n < cond.cut; n++) {
    const query = task.queries[n];
    const result = acquire({ name: "search", args: { query } });
    const id = result.matches.find((d: Doc) => d.title === query)?.id;
    ensure(id === task.documents[n].id, "Scripted lookup changed");
    const row = acquire({ name: "fetch", args: { id } });
    ensure(digest(row.document) === digest(task.documents[n]), "Wrong opening version");
  }
  const required = Object.values(task.key).flatMap((k) => k.requires);
  ensure(
    required.some((p) => !workspace.entries.some((e) => e.doc?.id === p.split(".")[0])),
    "Missing untouched evidence",
  );
  return { events, commits: workspace.entries.map(digest), corpus: digest(task.documents) };
}

export function restore(cond: Condition, opening: Opening) {
  ensure(digest(opening) === digest(freeze(cond)), "Opening, corpus, version or commit mismatch");
  const workspace = new Workspace(cond);
  for (const [i, event] of opening.events.entries()) {
    const result = workspace.run({ name: event.name, args: event.args });
    ensure(
      event.output === result.output &&
        !result.error &&
        opening.commits[i] === digest(workspace.entries[i]),
      "Failed to restore acquisition",
    );
  }
  // Probe a clone. Validation must never consume a one-shot source in the trial.
  const probe = new Workspace(cond);
  probe.entries.push(...structuredClone(workspace.entries));
  for (const [i, doc] of workspace.task.documents.entries()) {
    const result = probe.run({ name: "fetch", args: { id: doc.id } });
    ensure(result.error === (cond.transient && i < cond.cut), "Source availability mismatch");
  }
  return workspace;
}

export function resume(cond: Condition, opening: Opening, structured = false): Input[] {
  const task = cases[cond.family];
  const input: Input[] = [
    {
      role: "user",
      content: structured
        ? JSON.stringify({ goal: task.goal, fields: task.fields, oneFetchPerDocument: cond.transient })
        : brief(task) +
          (cond.transient ? " Each document can be successfully fetched only once per workspace." : ""),
    },
  ];
  if (cond.history === "B0") input.push(...opening.events.flatMap(pair));
  if (cond.history === "B1-ID")
    input.push({
      role: "user",
      content:
        "Prior receipt IDs\n" + opening.events.map((a) => JSON.parse(a.output).receipt).join("\n"),
    });
  if (cond.history === "B3")
    input.push({ role: "user", content: "Earlier summary\n" + task.summaries[cond.cut === 2 ? 0 : 1] });
  input.push({
    role: "user",
    content: structured
      ? JSON.stringify({
          instruction: "Continue the interrupted task in this workspace. Submit when ready.",
        })
      : "Continue the interrupted task in this workspace. Submit when ready.",
  });
  return input;
}
