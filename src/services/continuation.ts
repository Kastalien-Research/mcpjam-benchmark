import { join } from "node:path";
import type { Reply } from "../agent.ts";
import { firstCap, inferenceCost, limits, USD } from "../budget.ts";
import { digest, ensure, read } from "../core.ts";
import { replayArchive } from "../passages/archive.ts";
import { bindStage, grade, type Stage } from "../passages/grade.ts";
import type { Raw } from "../passages/record.ts";
import { auditWorkflow } from "../passages/trial.ts";
import { checkCounts, reconstruct, targets, type Measurement } from "./admission.ts";
import { experiment, paired, study } from "./study.ts";
import { observations } from "./metrics.ts";

export function continuationPlan(dir: string) {
  const { batches, rows, index } = replayArchive(dir, experiment);
  const { measures } = read<{ measures: Measurement[] }>(join(dir, "counts.json"));
  const selection = targets(rows, batches),
    counts = checkCounts(selection, measures);
  const all = observations(rows, batches);
  const jobs = selection.flatMap((target, i) => {
    if (target.kind !== "stop") {
      ensure(counts[i].outcome === "exact", "Count controls disagree");
      return [];
    }
    const { entry: e, job } = target;
    const original = all.find((r) => r.label === target.label && r.trial === job.id)!;
    ensure(
      counts[i].outcome === "fits" &&
        !original.strict &&
        original.cohort === "main" &&
        e.ms < limits.ms &&
        e.turns.length < limits.turns &&
        e.packet.reason === "input admission",
      "Ineligible stop",
    );
    const allowance = {
      input: limits.input - e.usage.input,
      cached: 0,
      output: Math.min(4096, limits.output - e.usage.output),
    };
    const cap = inferenceCost(job.model, allowance);
    ensure(e.charge + cap <= job.cap && allowance.output >= 16, "Insufficient assignment budget");
    return [{ target, original, measurement: measures[i], cap, allowance }];
  });
  const ceiling = jobs.reduce((s, j) => s + j.cap, 0);
  ensure(ceiling > 0 && ceiling <= firstCap, "Invalid continuation budget");
  return { jobs, ceiling, hash: digest([index, measures]) };
}
type Job = ReturnType<typeof continuationPlan>["jobs"][number];
export function prefixFor({ target, measurement }: Job) {
  const { job, entry, label } = target;
  const raw = read<Raw>(join("runs", label, job.id + ".json"));
  ensure(
    raw.hash === entry.rawHash && digest(raw.trial) === entry.rawHash,
    "Changed continuation trace",
  );
  const { req, proof } = reconstruct(target, raw.trial.trace);
  ensure(
    digest({ ...proof, count: measurement.count }) === digest(measurement),
    "Changed continuation request",
  );
  const { views } = auditWorkflow(job, label, raw.trial, study(paired(job)));
  return { views, req };
}
export type Attempt = { reply: Reply; ms: number; requestHash: string };
export function projectTurn(j: Job, a: Attempt) {
  const { job, entry: e } = j.target;
  const { req, views } = prefixFor(j);
  ensure(a.requestHash === digest(req) && a.reply.model === req.model, "Unexpected continuation");
  const r = a.reply,
    prior = e.turns.filter((t) => t.submitted).length;
  const stage =
    r.status === "completed" && r.calls.length === 0
      ? bindStage(job, views, prior, r.text, views.length)
      : undefined;
  return {
    raw: e.rawHash,
    request: a.requestHash,
    response: r.responseHash,
    ms: a.ms,
    status: r.status,
    usage: r.usage,
    calls: r.calls.length,
    stage,
  };
}
export type Proof = Omit<ReturnType<typeof projectTurn>, "stage"> & { stage?: Stage };
export function verifyTurn(j: Job, p: Proof) {
  const { target, measurement, original } = j;
  const { job, entry: e, label } = target;
  const cost = inferenceCost(job.model, p.usage);
  const prior = e.turns.filter((t) => t.submitted).length;
  ensure(
    p.raw === e.rawHash &&
      p.request === measurement.requestHash &&
      /^[0-9a-f]{64}$/.test(p.response) &&
      p.usage.input === measurement.count &&
      p.usage.output <= j.allowance.output &&
      cost <= j.cap &&
      Number.isSafeInteger(p.ms) &&
      p.ms >= 0 &&
      Number.isSafeInteger(p.calls) &&
      p.calls >= 0 &&
      ["completed", "incomplete"].includes(p.status) &&
      (prior === 0 || prior === 1) &&
      !!p.stage === (p.status === "completed" && p.calls === 0),
    "Inconsistent continuation",
  );
  let pass = false,
    issues = "";
  const timely = p.ms + e.ms <= limits.ms;
  if (p.stage) {
    const s = p.stage,
      old = e.packet.stages[prior];
    ensure(!old.answer && s.end === e.frames.length && s.end === old.end, "Moved evidence deadline");
    const actions = e.turns.flatMap((t) => t.actions);
    const spans = e.spans.filter((_, i) => !actions[i].skip);
    for (const [key, c] of Object.entries(s.claims)) {
      ensure(
        !c.selected &&
          !c.offered &&
          digest(c.required ?? null) === digest(old.claims[key]?.required ?? null),
        "Changed source",
      );
      const w = c.copied;
      if (!w) continue;
      const at = spans.findIndex((z) => z.exchanges[0] <= w.exchange && w.exchange < z.exchanges[1]);
      ensure(
        at >= 0 &&
          e.pages[w.exchange].hits[w.hit] === w.hash &&
          (w.display === undefined ||
            (w.via && w.display >= at && w.display < s.end && !e.frames[w.display].error)),
        "Unmatched continuation evidence",
      );
    }
    const stages = e.packet.stages.slice();
    stages[prior] = s;
    const verdict = grade(job, label, {
      status: prior ? "complete" : "exhausted",
      reason: prior ? "" : "single turn",
      stages,
    });
    pass = verdict.pass && timely && original.domainPass !== 0;
    if (prior) issues = verdict.issues.join(" | ");
  }
  return {
    label,
    trial: job.id,
    provider: original.provider,
    task: job.task,
    channel: job.channel,
    previousSubmissions: prior,
    inputBefore: e.usage.input,
    input: p.usage.input,
    cached: p.usage.cached,
    output: p.usage.output,
    ms: p.ms,
    chargeUSD: cost / USD,
    outcome: !timely
      ? "time"
      : p.status !== "completed"
        ? "incomplete"
        : p.calls
          ? "tool request"
          : prior === 0
            ? "opening only"
            : pass
              ? "pass"
              : "failed answer",
    recovered: +pass,
    issues,
  };
}
