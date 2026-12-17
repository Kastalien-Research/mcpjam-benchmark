import { join } from "node:path";
import { inferenceCost, limits, rates, type Bill } from "./budget.ts";
import { digest, ensure, read } from "./core.ts";
import { evaluate, traces, type Trial } from "./evaluate.ts";
import { fixture, type Capture } from "./omission/capture.ts";
import { plan, type Job } from "./plan.ts";
import { indexPassages } from "./references.ts";
import type { Channel } from "./live/tasks.ts";

export type Manifest = {
  date: string;
  seed: string;
  suite: string;
  recoveryGrader?: 1 | 2;
  capture?: string;
  from?: string;
  jobs: Job[];
  cap: number;
  rates: typeof rates;
  limits: typeof limits;
  revision: string;
  node: string;
};
export type RawRecord = { job: Job; trial: Trial; bills: Bill[]; hash: string; started: string };
export const isLabel = (s: string) => /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/.test(s);
export function referenceIndex(label: string | undefined, arm: Channel, root = "runs") {
  ensure(label && isLabel(label), "Supply the name of a completed live batch with --from");
  const id = "python-" + arm + "-new";
  const dir = join(root, label);
  const manifest = read<Manifest>(join(dir, "manifest.json"));
  checkPlan(manifest);
  const expected = manifest.jobs.find((j) => j.id === id);
  ensure(
    expected?.kind === "live" && read<{ finish: string }>(join(dir, "complete.json")).finish,
    "Missing live source",
  );
  const record = read<RawRecord>(join(dir, id + ".json"));
  const t = record.trial;
  ensure(
    t.kind === "live" &&
      t.cond.channel === arm &&
      digest(record.job) === digest(expected) &&
      record.hash === digest(t),
    "Invalid origin trace",
  );
  return indexPassages(t);
}
export function checkPlan(m: Manifest) {
  const jobs = plan(m.suite, m.seed);
  ensure(digest(m.jobs) === digest(jobs), "Plan or job order mismatch");
  ensure(
    m.cap === jobs.reduce((s, j) => s + j.cap, 0) &&
      digest(rates) === digest(m.rates) &&
      digest(limits) === digest(m.limits),
    "Plan limits changed",
  );
}
export function verifyLocal(label: string, root = "runs") {
  ensure(isLabel(label), "Invalid batch name");
  const dir = join(root, label);
  const m = read<Manifest>(join(dir, "manifest.json"));
  checkPlan(m);
  if (m.capture) ensure(isLabel(m.capture), "Invalid capture name");
  const f = m.capture ? fixture(read<Capture>(join(root, m.capture, "capture.json"))) : undefined;
  const complete = read<{ finish: string; charge: number }>(join(dir, "complete.json"));
  const rows = m.jobs.map((job) => {
    const file = join(dir, job.id);
    const raw = read<RawRecord>(file + ".json");
    const { trial: t, hash, bills } = raw;
    if (t.kind === "citations")
      ensure(
        digest(t.index) === digest(referenceIndex(m.from, t.cond.origin, root)),
        "Passage index mismatch",
      );
    ensure(
      digest(job) === digest(raw.job) &&
        hash === digest(t) &&
        job.kind === t.kind &&
        digest(job.cond) === digest(t.cond),
      "Trial assignment or content mismatch in " + file,
    );
    const turns = traces(t).flatMap((trace) => {
      ensure(
        trace.model === job.model && trace.status !== "invalid",
        "Invalid or wrong model in " + file,
      );
      return trace.turns;
    });
    const inference = turns.map((t) => inferenceCost(job.model, t.usage));
    const provider = t.kind === "live" ? t.exchanges.filter((e) => e.basis !== "blocked") : [];
    ensure(
      digest(inference) === digest(bills.filter((b) => b.label === "openai").map((b) => b.amount)),
      "Inference cost mismatch in " + file,
    );
    ensure(
      digest(provider.map((e) => ["exa" + e.path, e.cost])) ===
        digest(bills.filter((b) => b.label !== "openai").map((b) => [b.label, b.amount])),
      "Exa cost mismatch in " + file,
    );
    const charge = bills.reduce((s, b) => s + b.amount, 0);
    ensure(charge <= job.cap, "Over budget");
    const original = evaluate(job.id, t, f, m.recoveryGrader ?? 1);
    ensure(
      digest(original.grade) === digest(read(file + ".grade.json")),
      "Original verdict mismatch in " + file,
    );
    ensure(
      digest(original.exports) === digest(read(file + ".inspector.json")),
      "Inspector mismatch in " + file,
    );
    const current = evaluate(job.id, t, f);
    return { raw, charge, original: original.grade, grade: current.grade };
  });
  ensure(
    complete.charge === rows.reduce((s, r) => s + r.charge, 0) && complete.charge <= m.cap,
    "Batch cost mismatch",
  );
  return { label, m, complete, rows, f };
}
