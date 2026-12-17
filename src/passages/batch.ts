import { join } from "node:path";
import { firstCap, rates, limits } from "../budget.ts";
import { digest, ensure, read } from "../core.ts";
import { isLabel } from "../local.ts";
import { designHash, policy, prompts } from "./tasks.ts";
import { plan } from "./plan.ts";
import { summarizeRaw, verifyEntry, type Entry, type Raw } from "./record.ts";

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
export type Manifest = {
  design: ReturnType<typeof design>;
  date: string;
  revision: string;
  node: string;
};
export type Batch = { manifest: Manifest; entries: Entry[]; charge: number; finish: string };
export function verify(b: Batch) {
  const d = b.manifest.design;
  ensure(
    digest(d) === digest(design(d.label, d.suite, d.round, d.seed)) &&
      b.entries.length === d.jobs.length,
    "Different or incomplete batch design",
  );
  const rows = b.entries.map((entry, i) => verifyEntry(entry, d.jobs[i], d.label));
  ensure(
    b.charge === b.entries.reduce((s, e) => s + e.charge, 0) && b.charge <= d.cap,
    "Wrong batch total",
  );
  return rows;
}
export function local(label: string) {
  ensure(isLabel(label), "Invalid batch label");
  const path = join("runs", label),
    manifest = read<Manifest>(join(path, "manifest.json"));
  const { suite, round, seed } = manifest.design;
  const expected = design(label, suite, round, seed);
  ensure(digest(manifest.design) === digest(expected), "Local design mismatch");
  const entries = expected.jobs.map((job) => {
    const file = join(path, job.id);
    const raw = read<Raw>(file + ".json");
    ensure(digest(raw.job) === digest(job), "Local job mismatch");
    const { entry, scored, sdk } = summarizeRaw(raw, label);
    ensure(
      digest(scored) === digest(read(file + ".grade.json")) &&
        digest(sdk) === digest(read(file + ".inspector.json")),
      "Local exports changed",
    );
    return entry;
  });
  const { charge, finish } = read<{ charge: number; finish: string }>(join(path, "complete.json"));
  const batch = { manifest, entries, charge, finish };
  verify(batch);
  return batch;
}
