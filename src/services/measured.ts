import { digest, ensure } from "../core.ts";
import { inferenceCost, limits, USD } from "../budget.ts";
import { allowance } from "../counting.ts";
import { grade } from "../passages/grade.ts";
import { recompute } from "../passages/derive.ts";
import { verifyBatch, type Batch } from "../passages/batch.ts";
import { accounting } from "../passages/archive.ts";
import { observations, pairs } from "./metrics.ts";
import { experiment } from "./study.ts";
import { schedule } from "./schedule.ts";

// No new trajectory is sampled here. On the frozen history the old host
// would have stopped at the first measurement. A stopped job cannot pass.
// Remove only literal fallback witnesses to recover the previous matcher.
export function results(batches: Batch[]) {
  const rows = batches.flatMap((b) => verifyBatch(b, experiment));
  const obs = observations(rows, batches);
  const trials = rows.map(({ job, entry: e, label, verdict }, i) => {
    const m = obs[i],
      measurements = e.admissions;
    const batch = batches.find((b) => b.manifest.design.label === label)!;
    const position = batch.entries.findIndex((v) => v.id === job.id);
    const interruptions = (batch.resumes ?? []).filter((c) => c.next === job.id);
    ensure(
      job.measured && job.literalCopies && measurements && e.countAllowance !== undefined,
      "Expected a measured job",
    );
    const old = structuredClone(e.packet);
    const usedLiteral: string[] = [];
    for (const stage of old.stages)
      for (const [k, c] of Object.entries(stage.claims)) {
        if (c.copied?.literal) {
          usedLiteral.push(k);
          delete c.copied;
        }
      }
    const prior = grade({ ...job, literalCopies: undefined }, label, old);
    const oldSupport = prior.fields.filter((f) => f.supported).length;
    const countOnly = +(prior.pass && m.domainPass !== 0);
    const threatened = measurements.length > 0;
    const literalOnly = threatened ? 0 : m.strict;
    const legacy = threatened ? 0 : countOnly;
    ensure(
      countOnly <= m.strict && oldSupport <= m.supported && m.strict === +verdict.pass,
      "Nonmonotone correction",
    );
    const allowed = measurements.filter((c) => c.turn < e.turns.length).length;
    const checkMs = measurements.reduce((s, c) => s + c.ms, 0);
    const rawCost = e.charge - e.countAllowance;
    // Sunk calls that produced the last display before a forecast denial
    // belong to both paths. Only subsequent generations and their own
    // upstream requests can be attributed to continuing past that point.
    const first = measurements[0]?.turn ?? e.turns.length;
    const priorActions = e.turns.slice(0, first).flatMap((t) => t.actions).length;
    const priorRequests = priorActions ? e.spans[priorActions - 1].exchanges[1] : 0;
    const continuedPages = e.pages.slice(priorRequests).filter((p) => p.basis !== "blocked");
    const extraModel = e.turns.slice(first).reduce((s, t) => s + inferenceCost(job.model, t.usage), 0);
    const extraWork = extraModel + continuedPages.reduce((s, p) => s + p.cost, 0);
    ensure(extraWork <= rawCost && (allowed > 0 || extraWork === 0), "Wrong cost after old stop");
    // Descriptive only. Rewrite just an existing decision string from
    // submitted values and retain procedure, evidence and format checks.
    const derived = recompute(rows[i]);
    const recomputed = +(derived.after.pass && m.domainPass !== 0);
    const serviceHolds = e.pages.filter((p) => p.basis === "reserved").reduce((s, p) => s + p.cost, 0);
    ensure(rawCost <= job.cap && checkMs <= e.ms + measurements.length, "Metering discrepancy");
    return {
      ...m,
      firstInPair: +(position % 2 === 0),
      interruptions: interruptions.map((r) => r.reason).join("|"),
      restoredOpening: +interruptions.some((r) => r.restored),
      invalidParameters: e.parameterErrors?.length ?? 0,
      formatOnly: +(!m.strict && verdict.issues.every((issue) => issue.endsWith("wrong keys"))),
      recomputed,
      derivationGain: +(!m.strict && recomputed),
      derivationLoss: +(m.strict && !recomputed),
      legacy,
      countOnly,
      literalOnly,
      gainedByAdmission: m.strict - literalOnly,
      gainedByLiteral: m.strict - countOnly,
      literalFields: usedLiteral.join("|"),
      additionalSupported: m.supported - oldSupport,
      threatened: +threatened,
      counts: measurements.length,
      allowed,
      continuedTurns: e.turns.length - first,
      continuedRequests: continuedPages.length,
      continuedWorkUSD: extraWork / USD,
      checkMs,
      firstCountTurn: measurements.length ? measurements[0].turn + 1 : "",
      countHoldUSD: e.countAllowance / USD,
      serviceHoldUSD: serviceHolds / USD,
      workloadUSD: rawCost / USD,
    };
  });
  const counts = rows.flatMap(({ entry: e, job, label }, i) =>
    e.admissions!.map((r) => ({
      label,
      trial: job.id,
      provider: obs[i].provider,
      channel: job.channel,
      task: job.task,
      turn: r.turn + 1,
      prior: r.used,
      forecast: r.forecast,
      measured: r.count,
      remaining: limits.input - r.used - r.count,
      actual: e.turns.at(r.turn)?.usage.input ?? "",
      outcome: e.turns[r.turn] ? "executed" : e.packet.reason === "time" ? "time" : "over budget",
      countMs: r.ms,
      holdUSD: allowance(job.model, r.forecast) / USD,
      requestHash: r.request,
      countHash: r.body,
    })),
  );
  const paired = pairs(trials);
  const money = accounting(batches);
  const held = rows.reduce((n, r) => n + r.entry.countAllowance!, 0);
  return { rows, trials, counts, paired, money, held };
}
export type Trial = ReturnType<typeof results>["trials"][number];

export function checkSchedule(batches: Batch[], requireAll = false) {
  ensure(batches.length > 0 && batches.length <= schedule.length, "Invalid schedule length");
  if (requireAll) ensure(batches.length === schedule.length, "Incomplete scheduled comparison");
  const policies = new Map<string, string>();
  for (const [i, b] of batches.entries()) {
    ensure(digest(b.manifest.design) === digest(schedule[i]), "Different schedule or missing batch");
    for (const [j, e] of b.entries.entries()) {
      const job = schedule[i].jobs[j],
        key = job.provider + "/" + job.channel;
      ensure(!policies.has(key) || policies.get(key) === e.policy, "Tool policy drift");
      policies.set(key, e.policy);
    }
  }
}
