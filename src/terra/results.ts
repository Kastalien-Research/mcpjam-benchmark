import { ensure } from "../core.ts";
import { providers, type Provider } from "../services/providers.ts";
import { fresh, type FreshTask } from "../passages/fresh.ts";
import { authority } from "./bls.ts";
import { USD } from "../budget.ts";
import { pairedResponses, verifyPacket, type Packet, type Archive } from "./archive.ts";
import { brief, question, type Channel } from "./protocol.ts";

export const services = {
  exa: "Exa",
  firecrawl: "Firecrawl",
  perplexity: "Perplexity",
  tavily: "Tavily",
};
export const taskNames: Record<FreshTask, string> = {
  sqlite49: "SQLite 3.49",
  sqlite43: "SQLite 3.43",
  node22: "Node.js 22",
  node24: "Node.js 24",
  python312: "Python 3.12",
  python39: "Python 3.9",
  employment: "BLS employment",
  prices: "BLS prices",
};
function assignment(packet: Packet) {
  const r = verifyPacket(packet);
  const reviewed = verifyPacket(packet, true).verdict;
  const calls = packet.turns.flatMap((t) => t.calls);
  const proof = pairedResponses(packet);
  const claims = r.verdict.fields.map((f, i) => {
    const original = brief(r.task, f.stage).facts[f.key];
    const cited = calls.flatMap((c) => c.cited).find((w) => w.ref === f.ref && w.key === f.key);
    return {
      key: f.key,
      stage: f.stage,
      value: f.value,
      expected: original.value,
      ref: f.ref,
      url: f.url && authority(f.url, true) ? f.url : null,
      // Describe rejected addresses without following or accepting them.
      ...(f.url?.startsWith("http://") &&
      authority("https:" + f.url.slice(5), true) === authority(original.url, true)
        ? { httpSource: true }
        : {}),
      ...(original.url.startsWith("https://nodejs.org/en/") &&
      f.url === original.url.replace("/en/blog/", "/blog/")
        ? { missingLocale: true }
        : {}),
      ...(f.url?.startsWith(original.url + "?") && !authority(f.url, true) ? { querySource: true } : {}),
      authority: original.url,
      primary: f.supported,
      reviewed: reviewed.fields[i].supported,
      reason: f.reason,
      text: cited?.text ?? "",
      path: f.path?.join(".") ?? "",
      originalHash:
        f.sourceHash ??
        cited?.sources.find((x) => authority(x.url, true) === authority(original.url, true))?.hash,
      receipt: f.deliveryHash,
    };
  });
  const events = proof.events.map((e) => e.comparison);
  return {
    session: r.session,
    traceHash: r.traceHash,
    version: r.version,
    primary: r.verdict.pass,
    reviewed: reviewed.pass,
    correct: r.verdict.correct,
    policy: r.verdict.policy,
    decision: r.verdict.submitted,
    expected: r.verdict.expected,
    derived: r.verdict.derived,
    claims,
    requests: r.requests,
    searches: r.searches,
    blocked: r.blocked,
    errors: r.toolErrors,
    estimated: r.estimated,
    ms: r.ms,
    turns: r.turns,
    input: r.input,
    output: r.output,
    reasoning: r.reasoning,
    cached: r.cached,
    written: r.written,
    peak: r.peakInput,
    inference: r.inferenceNanoUSD,
    service: r.serviceNanoUSD,
    charge: r.serviceNanoUSD + r.inferenceNanoUSD,
    displayed: calls.reduce((s, c) => s + c.bytes, 0),
    large: calls.filter((c) => c.bytes > 12288).length,
    steps: calls.map((c) => ({
      tool: c.name,
      view: c.representation,
      bytes: c.bytes,
      ms: c.ms,
      statuses: c.requests.map((e) => e.status),
      error: c.failed,
    })),
    ...(r.channel === "mcp"
      ? {
          comparison: {
            upstream: proof.fields.filter((f) => f.upstream).length,
            direct: proof.fields.filter((f) => f.direct).length,
            mcp: proof.fields.filter((f) => f.mcp).length,
            fields: proof.fields,
            calls: events.length,
            directBytes: events.reduce((s, e) => s + e.rawBytes, 0),
            mcpBytes: events.reduce((s, e) => s + e.mcpBytes, 0),
          },
        }
      : {}),
  };
}
export type Assignment = ReturnType<typeof assignment>;
export type Pair = {
  provider: Provider;
  task: FreshTask;
  round: number;
  first: Channel;
  api: Assignment;
  mcp: Assignment;
  cohort: "core" | "extension" | "reversed";
  batch: string;
};
export function pairs(batches: Archive[]) {
  const out: Pair[] = [];
  const seen = new Set<string>();
  for (const {
    manifest: { design: d },
    packets,
  } of batches) {
    if (d.mode !== "live") continue;
    for (let i = 0; i < packets.length; i += 2) {
      const pair = packets.slice(i, i + 2);
      const { provider, task, channel: first } = pair[0].report;
      ensure(
        pair.length === 2 &&
          pair.every((t) => t.report.provider === provider && t.report.task === task) &&
          first !== pair[1].report.channel,
        "Unmatched pair",
      );
      const id = [d.round, provider, task].join("/");
      ensure(!seen.has(id), "Repeated pairing");
      seen.add(id);
      const api = assignment(pair.find((x) => x.report.channel === "api")!);
      const mcp = assignment(pair.find((x) => x.report.channel === "mcp")!);
      const cohort =
        d.round > 1 ? "reversed" : task === "sqlite49" || task === "node22" ? "core" : "extension";
      if (d.round === 2)
        ensure(
          out.some(
            (t) => t.round === 1 && t.task === task && t.provider === provider && t.first !== first,
          ),
          "Order must reverse",
        );
      out.push({ provider, task, round: d.round, first, cohort, batch: d.label, api, mcp });
    }
  }
  return out;
}
export function checkCore(data: Pair[]) {
  for (const p of providers)
    for (const task of ["sqlite49", "node22"])
      ensure(
        data.some((d) => d.provider === p && d.task === task && d.round === 1),
        "Missing core pair",
      );
}
export function summary(data: Pair[], rule: "primary" | "reviewed" = "primary") {
  const both = data.filter((d) => d.api[rule] && d.mcp[rule]).length;
  const apiOnly = data.filter((d) => d.api[rule] && !d.mcp[rule]).length;
  const mcpOnly = data.filter((d) => !d.api[rule] && d.mcp[rule]).length;
  const rows = data.flatMap((d) => [d.api, d.mcp]);
  const comparison = data.map((d) => d.mcp.comparison!);
  return {
    n: data.length,
    both,
    apiOnly,
    mcpOnly,
    neither: data.length - both - apiOnly - mcpOnly,
    api: both + apiOnly,
    mcp: both + mcpOnly,
    difference: data.length ? (mcpOnly - apiOnly) / data.length : 0,
    cost: rows.reduce((s, r) => s + r.charge, 0),
    requests: rows.reduce((s, r) => s + r.requests, 0),
    blocked: rows.reduce((s, r) => s + r.blocked, 0),
    estimated: rows.reduce((s, r) => s + r.estimated, 0),
    upstream: comparison.reduce((s, c) => s + c.upstream, 0),
    mcpFacts: comparison.reduce((s, c) => s + c.mcp, 0),
    directFacts: comparison.reduce((s, c) => s + c.direct, 0),
    calls: comparison.reduce((s, c) => s + c.calls, 0),
    large: rows.reduce((s, r) => s + r.large, 0),
    peak: Math.max(0, ...rows.map((r) => r.peak)),
    correct: rows.filter((r) => r.correct).length,
  };
}
export const dollars = (n: number) => "$" + (n / USD).toFixed(4);
export function csv(data: Pair[], full = false) {
  const rows = data.flatMap((d) =>
    (["api", "mcp"] as const).map((channel) => {
      const a = d[channel];
      return {
        session: a.session,
        cohort: full ? (d.batch.startsWith("terra-full-") ? "remaining-four" : "first-four") : d.cohort,
        provider: d.provider,
        mcpVersion: a.version,
        task: d.task,
        round: d.round,
        channel,
        first: d.first === channel,
        primary: a.primary,
        reviewed: a.reviewed,
        answerCorrect: a.correct,
        domainPolicy: a.policy,
        primarySupport: a.claims.filter((c) => c.primary).length,
        reviewedSupport: a.claims.filter((c) => c.reviewed).length,
        requests: a.requests,
        searches: a.searches,
        blocked: a.blocked,
        errors: a.errors,
        estimated: a.estimated,
        turns: a.turns,
        input: a.input,
        output: a.output,
        cached: a.cached,
        written: a.written,
        reasoning: a.reasoning,
        peakInput: a.peak,
        ms: a.ms,
        displayedBytes: a.displayed,
        above12KiB: a.large,
        inferenceUSD: a.inference / USD,
        serviceUSD: a.service / USD,
        totalUSD: a.charge / USD,
        sameResponseCalls: a.comparison?.calls,
        upstreamFacts: a.comparison?.upstream,
        directFacts: a.comparison?.direct,
        mcpFacts: a.comparison?.mcp,
        sameResponseDirectBytes: a.comparison?.directBytes,
        sameResponseMCPBytes: a.comparison?.mcpBytes,
        traceHash: a.traceHash,
      };
    }),
  );
  return (
    [Object.keys(rows[0]).join(","), ...rows.map((row) => Object.values(row).join(","))].join("\n") +
    "\n"
  );
}
export function goals(task: FreshTask) {
  ensure(Object.hasOwn(fresh, task), "Unknown task");
  return ([0, 1] as const).map((stage) => JSON.parse(question(task, stage)).goal as string);
}
