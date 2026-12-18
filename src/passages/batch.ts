import { join } from "node:path";
import { existsSync, readdirSync } from "node:fs";
import { firstCap, rates, limits, inferenceCost } from "../budget.ts";
import type { restoreOpening } from "./restore.ts";
import { digest, ensure, read, save } from "../core.ts";
import { isLabel } from "../local.ts";
import { designHash, policy, prompts } from "./tasks.ts";
import { plan } from "./plan.ts";
import { summarizeRaw, verifyEntry, type Entry, type Raw, type Study } from "./record.ts";

export function design(label: string, suite: string, round: number, seed: string) {
  ensure(isLabel(seed) && isLabel(label), "Bad label or seed");
  const jobs = plan(suite, round, seed);
  const cap = jobs.reduce((s, j) => s + j.cap, 0);
  ensure(cap <= firstCap, "Over budget");
  return {
    label,
    suite,
    round,
    seed,
    jobs,
    cap,
    rates,
    limits,
    study: digest([designHash(), policy, jobs.map((j) => prompts(j.task, j.mode, j.contract))]),
  };
}
export type Experiment = {
  design: typeof design;
  spec?: (job: Raw["job"]) => Study;
};
const original: Experiment = { design };
export type Manifest = {
  design: ReturnType<typeof design>;
  date: string;
  revision: string;
  node: string;
};
export const interruptions = [
  "openai-503",
  "service-5xx",
  "transport",
  "rate-limit",
  "export",
  "tool-parameters",
] as const;
export function pending(entries: Entry[]) {
  return (
    entries
      .flatMap((e) => e.pages)
      .filter((p) => p.basis === "reserved")
      .reduce((s, p) => s + p.cost, 0) + entries.reduce((s, e) => s + (e.countAllowance ?? 0), 0)
  );
}
export type Resume = {
  date: string;
  revision: string;
  next: string;
  reason: (typeof interruptions)[number];
  restored?: ReturnType<typeof restoreOpening>["proof"];
  settledOverhead: number;
  uncertain: number;
};
export type Batch = {
  manifest: Manifest;
  entries: Entry[];
  charge: number;
  finish: string;
  resumes?: Resume[];
};
export const verify = (batch: Batch) => verifyBatch(batch, original);
export function verifyBatch(b: Batch, experiment: Experiment) {
  const d = b.manifest.design;
  ensure(
    digest(d) === digest(experiment.design(d.label, d.suite, d.round, d.seed)) &&
      b.entries.length === d.jobs.length,
    "Different or incomplete batch design",
  );
  const rows = b.entries.map((entry, i) =>
    verifyEntry(entry, d.jobs[i], d.label, experiment.spec?.(d.jobs[i])),
  );
  for (const group of Map.groupBy(
    rows,
    (r) => (experiment.spec?.(r.job).provider ?? "exa") + r.job.channel,
  ).values())
    ensure(
      new Set(group.map((r) => r.entry.policy)).size === 1,
      "Policy or tools changed within a channel",
    );
  let prior = -1,
    overhead = 0,
    reservations = 0;
  for (const r of b.resumes ?? []) {
    const pos = d.jobs.findIndex((j) => j.id === r.next);
    if (r.reason === "tool-parameters") {
      const saved = r.restored,
        e = b.entries[pos],
        first = e?.turns[0],
        action = first?.actions[0];
      ensure(
        saved &&
          e?.admissions &&
          d.jobs[pos].channel === "mcp" &&
          first &&
          action &&
          /^[0-9a-f]{64}$/.test(saved.hash) &&
          first.request === saved.request &&
          first.actions.length === 1 &&
          action.error &&
          !action.skip &&
          action.tool === saved.tool &&
          e.parameterErrors?.[0] === 0 &&
          e.spans[0].wire[1] === 1 &&
          e.spans[0].exchanges[1] === 0 &&
          first.ms <= saved.elapsedMs &&
          saved.elapsedMs <= e.ms &&
          saved.charge === inferenceCost(d.jobs[pos].model, first.usage),
        "Invalid restored opening",
      );
    } else ensure(!r.restored, "Unexpected restored turn");
    ensure(
      pos >= 0 &&
        pos >= prior &&
        interruptions.includes(r.reason) &&
        Number.isSafeInteger(r.settledOverhead) &&
        r.settledOverhead >= overhead &&
        Number.isSafeInteger(r.uncertain) &&
        r.uncertain >= reservations,
      "Invalid resumption",
    );
    prior = pos;
    overhead = r.settledOverhead;
    reservations = r.uncertain;
  }
  ensure(
    b.charge === b.entries.reduce((s, e) => s + e.charge, 0) &&
      b.charge + overhead + reservations <= d.cap,
    "Wrong batch total",
  );
  return rows;
}
// Replay the full contiguous prefix before allowing any more paid work.
// A missing export or a completed assignment beyond a gap is a hard stop.
export function prefix(
  label: string,
  root = "runs",
  restoreExports = false,
  experiment: Experiment = original,
) {
  ensure(isLabel(label), "Invalid batch label");
  const path = join(root, label),
    manifest = read<Manifest>(join(path, "manifest.json"));
  const { suite, round, seed } = manifest.design;
  const expected = experiment.design(label, suite, round, seed);
  ensure(digest(manifest.design) === digest(expected), "Local design mismatch");
  if (restoreExports)
    ensure(!existsSync(join(path, "complete.json")), "Cannot restore a completed batch");
  const entries: Entry[] = [];
  for (const job of expected.jobs) {
    const file = join(path, job.id);
    const present = [".json", ".grade.json", ".inspector.json"].map((s) => existsSync(file + s));
    if (!present.some(Boolean)) continue;
    ensure(
      (present.every(Boolean) || (restoreExports && present[0])) &&
        expected.jobs[entries.length].id === job.id,
      "Incomplete or noncontiguous job exports",
    );
    const raw = read<Raw>(file + ".json");
    ensure(digest(raw.job) === digest(job), "Local job mismatch");
    const { entry, scored, sdk } = summarizeRaw(raw, label, experiment.spec?.(job));
    if (restoreExports && !present[1]) save(file + ".grade.json", scored);
    if (restoreExports && !present[2]) save(file + ".inspector.json", sdk);
    ensure(
      digest(scored) === digest(read(file + ".grade.json")) &&
        digest(sdk) === digest(read(file + ".inspector.json")),
      "Local exports changed",
    );
    entries.push(entry);
  }
  const resumes = readdirSync(path)
    .filter((n) => /^resume-\d+\.json$/.test(n))
    .map((_, i) => read<Resume>(join(path, "resume-" + (i + 1) + ".json")));
  return { manifest, entries, resumes };
}
export const local = (label: string) => localBatch(label, original);
export function localBatch(label: string, experiment: Experiment) {
  const { manifest, entries, resumes } = prefix(label, "runs", false, experiment);
  const { charge, finish } = read<{ charge: number; finish: string }>(
    join("runs", label, "complete.json"),
  );
  const batch = { manifest, entries, charge, finish, ...(resumes.length ? { resumes } : {}) };
  verifyBatch(batch, experiment);
  return batch;
}
