import { inferenceCost, money, rates, USD } from "./budget.ts";
import type { Scored } from "./evidence.ts";
import { scorePacket } from "./live/grade.ts";
import { phases, scoreOmission } from "./omission/grade.ts";
import type { RecoveryVerdict } from "./recovery/grade.ts";
import { digest, ensure, type Verdict } from "./core.ts";

const total = (ns: number[]) => ns.reduce((s, n) => s + n, 0);
const ratio = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 + "%" : "—");

function observation(
  row: Scored,
  meters: Scored["meters"],
  grade: Verdict,
  phase: string,
  task: string,
  arm: string,
) {
  const { label, e, job } = row,
    { proof } = e;
  const calls = meters.turns.flatMap((t) => t.actions);
  const g = proof.kind === "recovery" ? (grade as RecoveryVerdict).recovery : undefined;
  const pages = proof.kind === "live" ? proof.pages : [];
  // Count each required fact once per submission, even if it occurred in
  // several results. A model can have been shown a fact and still fail it.
  const live = proof.kind === "live" ? proof.packet : undefined;
  const anchors = live?.stages.flatMap((stage) => Object.values(stage.available));
  const api = total(pages.map((p) => p.cost)),
    inference = inferenceCost(job.model, meters.usage);
  const uncached =
    meters.usage.input * rates[job.model].input + meters.usage.output * rates[job.model].output;
  const ignoringLength = proof.kind === "live" ? scorePacket(proof.packet, true) : grade;
  return {
    batch: label,
    trial: e.id,
    model: job.model,
    kind: job.kind,
    task,
    arm,
    phase,
    history: job.kind === "recovery" ? job.cond.history : "",
    transient: job.kind === "recovery" ? Number(job.cond.transient) : "",
    strict: Number(grade.pass),
    values: Number(grade.semantic),
    original: proof.kind === "recovery" ? Number(row.original.pass) : "",
    ignoreQuoteLength: proof.kind === "live" ? Number(ignoringLength.pass) : "",
    required: grade.fields.length,
    supported: grade.fields.filter((f) => f.supported).length,
    correctUnsupported: grade.fields.filter((f) => f.correct && !f.supported).length,
    sourceAvailable: anchors?.filter((a) => a.length > 0).length ?? "",
    replyAvailable:
      live?.channel === "mcp" ? anchors!.filter((a) => a.some((m) => m.server)).length : "",
    displayAvailable:
      anchors?.filter((a) => a.some((m) => m.display && (live?.channel === "api" || m.server))).length ??
      "",
    issues: grade.issues.join(" | "),
    turns: meters.turns.length,
    actions: calls.length,
    errors: calls.filter((c) => c.error).length,
    exaRequests: pages.filter((p) => p.basis !== "blocked").length,
    blocked: pages.filter((p) => p.basis === "blocked").length,
    input: meters.usage.input,
    cached: meters.usage.cached,
    output: meters.usage.output,
    catalogueBytes: meters.toolBytes,
    displayBytes: total(calls.map((c) => c.bytes)),
    truncations: calls.filter((c) => c.truncated).length,
    ms: meters.ms,
    inferenceMs: total(meters.turns.map((t) => t.ms)),
    actionMs: total(calls.map((c) => c.ms)),
    startupMs: proof.kind === "live" ? proof.startupMs : "",
    inferenceUSD: inference / USD,
    exaUSD: api / USD,
    totalUSD: (inference + api) / USD,
    uncachedUSD: (uncached + api) / USD,
    duplicateFetches: g?.duplicateFetches ?? "",
    repeatedQueries: g?.repeatedQueries ?? "",
    firstHistoryAction: g?.firstHistorical ?? "",
    firstNewAction: g?.firstNewRequired ?? "",
    priorRequired: g?.priorRequired ?? "",
    priorVisible: g?.priorVisible ?? "",
    priorCited: g?.priorCited ?? "",
    pureHistorical: g?.pureHistorical ?? "",
    newRequired: g?.newRequired ?? "",
    newVisible: g?.newVisible ?? "",
    newCited: g?.newCited ?? "",
    originalReads: calls.filter((c) => c.name === "open_original" && !c.error).length,
  };
}
export function metrics(rows: Scored[]) {
  return rows.flatMap((row) => {
    const { job, grade, meters, e } = row,
      { proof } = e;
    if (proof.kind === "omission") {
      const review = scoreOmission(proof.packet);
      return phases.map((p) =>
        observation(row, proof.meters[p], review.phases[p], p, "python", proof.packet.representation),
      );
    }
    if (job.kind === "citations")
      return [observation(row, meters, grade, "citations", "python-" + job.cond.origin, job.cond.mode)];
    if (job.kind === "live") {
      const { task, channel, guide } = job.cond;
      return [observation(row, meters, grade, "job", task, guide ? "api-guide" : channel)];
    }
    if (job.kind === "recovery") {
      const { family, variant, cue } = job.cond;
      return [observation(row, meters, grade, "continuation", family, cue ? "A3-cue" : variant)];
    }
    throw new Error("Mixed record");
  });
}
export type Metric = ReturnType<typeof observation>;
export function csv(rows: Metric[]) {
  const quote = (v: string | number) =>
    typeof v === "number" ? String(v) : '"' + v.replaceAll('"', '""') + '"';
  return (
    [Object.keys(rows[0]).join(","), ...rows.map((r) => Object.values(r).map(quote).join(","))].join(
      "\n",
    ) + "\n"
  );
}
export function pairs(rows: Metric[]) {
  const groups = Map.groupBy(
    rows.filter((r) => r.kind === "live"),
    (r) => [r.batch, r.task, r.model].join("/"),
  );
  const result = [];
  for (const [key, trials] of groups) {
    const a = trials.find((t) => t.arm === "api"),
      b = trials.find((t) => t.arm === "mcp");
    if (!a || !b) continue;
    result.push({
      key,
      api: a,
      mcp: b,
      cell: a.strict ? (b.strict ? "both" : "api") : b.strict ? "mcp" : "neither",
    });
  }
  return result;
}
// A pooled summary is opt-in. Require repeated cells under the same plan.
// Keep independent validation, different server policies and different
// omission captures out of a primary estimate unless analyzed separately.
export function blocks(rows: Scored[], labels: string[]) {
  ensure(labels.length > 0 && new Set(labels).size === labels.length, "Choose distinct batch labels");
  const batches = Map.groupBy(rows, (r) => r.label);
  let design: string | undefined;
  return labels.flatMap((label) => {
    const batch = batches.get(label);
    ensure(batch, "Unknown batch " + label);
    const signature = digest(
      batch
        .map(({ job, e }) => {
          const t = e.proof;
          return digest([
            // The order of the two isolated forks is randomized by block.
            job.kind === "omission"
              ? { ...job, cond: { representation: job.cond.representation } }
              : job,
            t.kind === "omission" ? t.packet.hash : t.kind === "live" ? t.meters.policy : null,
          ]);
        })
        .sort(),
    );
    ensure(
      !design || signature === design,
      "Cannot pool different assignments, live policies or frozen responses",
    );
    design = signature;
    return batch;
  });
}
// Each pair of repeats is used once within a task. The comparisons overlap.
export function disagreements(trials: Metric[]) {
  let compared = 0,
    changed = 0;
  for (const group of Map.groupBy(trials, (t) => digest([t.task, t.model, t.arm])).values()) {
    const passed = total(group.map((t) => t.strict));
    compared += (group.length * (group.length - 1)) / 2;
    changed += passed * (group.length - passed);
  }
  return { changed, compared };
}
export function summarize(rows: Metric[]) {
  const groups = Map.groupBy(rows, (r) =>
    [r.model, r.arm, r.history, r.phase].filter(Boolean).join(" "),
  );
  for (const key of [...groups.keys()].sort()) {
    const items = groups.get(key)!;
    const passed = total(items.map((t) => t.strict));
    const charge = total(items.map((t) => Math.round(t.totalUSD * USD)));
    const values = total(items.map((t) => t.values)),
      repeats = total(items.map((t) => Number(t.duplicateFetches)));
    const supported = total(items.map((t) => t.supported)),
      required = total(items.map((t) => t.required));
    const detail = items[0].kind === "recovery" ? ", " + repeats + " duplicate fetches" : "";
    console.log(
      key,
      `${passed}/${items.length} strict (${ratio(passed, items.length)}), ${values}/${items.length} correct values, ${supported}/${required} fields supported, ${money(charge)}${detail}`,
    );
  }
  for (const [model, items] of Map.groupBy(pairs(rows), (r) => r.api.model)) {
    const count = (cell: string) => items.filter((i) => i.cell === cell).length;
    console.log(
      model,
      `${count("both")} both, ${count("mcp")} MCP only, ${count("api")} API only, ${count("neither")} neither`,
    );
    for (const [task, subset] of Map.groupBy(items, (i) => i.api.task)) {
      console.log("  " + task + " · " + subset.map((i) => i.api.batch + " " + i.cell).join(" · "));
    }
    for (const arm of ["api", "mcp"] as const) {
      const { changed, compared } = disagreements(items.map((p) => p[arm]));
      if (compared)
        console.log(`  ${arm.toUpperCase()} repeat disagreement ${changed}/${compared} within tasks`);
    }
  }
}
