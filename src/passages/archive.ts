import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { digest, ensure, read, save } from "../core.ts";
import { isLabel } from "../local.ts";
import {
  local,
  localBatch,
  pending,
  verify,
  verifyBatch,
  type Batch,
  type Experiment,
} from "./batch.ts";
import { page, urls } from "./sources.ts";
import { normalize } from "../live/grade.ts";
import { jobCase, names } from "./tasks.ts";
import type { Result } from "./record.ts";

type Probe = {
  label: string;
  date: string;
  charge: number;
  results: {
    body: { urls: string[]; text: { maxCharacters: number } };
    hash: string;
    status: number;
    cost: number;
    basis: string;
  }[];
};
function checkProbe(p: Probe) {
  ensure(
    isLabel(p.label) &&
      digest(p.results.flatMap((r) => r.body.urls)) === digest(Object.values(urls)) &&
      p.results.every(
        (r) =>
          r.body.text.maxCharacters === 16000 &&
          r.status === 200 &&
          r.body.urls.length === 3 &&
          /^[0-9a-f]{64}$/.test(r.hash) &&
          Number.isSafeInteger(r.cost) &&
          r.cost >= 0 &&
          r.cost <= r.body.urls.length * 1_000_000 &&
          ["estimate", "reported"].includes(r.basis),
      ) &&
      p.charge === p.results.reduce((s, r) => s + r.cost, 0),
    "Unmatched page check",
  );
}
function checkPages(dir: string, p: Probe) {
  const pages = p.results.flatMap((r, i) => {
    const body = read<{ results: { url: string; text: string }[] }>(join(dir, String(3 * i) + ".json"));
    ensure(digest(body) === r.hash, "Changed preflight response");
    return body.results;
  });
  for (const name of names) {
    const task = jobCase(name);
    for (const brief of [task.opening, task.followup]) {
      for (const [key, rule] of Object.entries(brief.facts)) {
        const hit = pages.find((h) => page(h.url) === page(rule.url));
        ensure(
          hit && typeof hit.text === "string" && rule.anchor.test(normalize(hit.text.slice(0, 7500))),
          "Missing page check anchor for " + name + "/" + key,
        );
      }
    }
  }
}
type Index = {
  format: 1;
  batches: { label: string; hash: string }[];
  probe?: Probe;
  charge: number;
  supplementHash?: string;
};
export function accounting(batches: Batch[], probe = 0) {
  const attempts = batches.reduce((s, b) => s + b.charge, 0),
    held = batches.reduce((s, b) => s + pending(b.entries), 0);
  const overhead = batches.reduce((s, b) => s + (b.resumes?.at(-1)?.settledOverhead ?? 0), 0);
  const interrupted = batches.reduce((s, b) => s + (b.resumes?.at(-1)?.uncertain ?? 0), 0);
  const settled = attempts - held + overhead + probe;
  const uncertain = held + interrupted;
  return {
    attempts,
    held,
    probe,
    overhead,
    interrupted,
    settled,
    uncertain,
    total: settled + uncertain,
  };
}
export function buildArchive(
  path: string,
  labels: string[],
  probe?: string,
  experiment?: Experiment,
  supplementHash?: (batches: Batch[]) => string,
) {
  ensure(
    !existsSync(path) &&
      labels.length > 0 &&
      new Set(labels).size === labels.length &&
      labels.every(isLabel),
    "Use a new directory and distinct local labels",
  );
  const index: Index = { format: 1, batches: [], charge: 0 };
  if (probe) {
    ensure(isLabel(probe) && !labels.includes(probe), "Bad page check label");
    const dir = join("runs", probe);
    const p = read<Probe>(join(dir, "probe.json"));
    checkProbe(p);
    ensure(p.label === probe, "Wrong preflight record");
    checkPages(dir, p);
    index.probe = p;
    index.charge += p.charge;
  }
  const batches = labels.map((label) => (experiment ? localBatch(label, experiment) : local(label)));
  if (supplementHash) index.supplementHash = supplementHash(batches);
  mkdirSync(path, { recursive: true });
  for (const batch of batches) {
    const { manifest, entries, charge, finish } = batch;
    const { label } = manifest.design;
    index.batches.push({ label, hash: digest(batch) });
    index.charge += charge;
    const body =
      '{"manifest":' +
      JSON.stringify(manifest) +
      ',\n"entries":[\n' +
      entries.map((e) => JSON.stringify(e)).join(",\n") +
      '\n],"charge":' +
      charge +
      ',"finish":' +
      JSON.stringify(finish) +
      (batch.resumes ? ',\n"resumes":' + JSON.stringify(batch.resumes) : "") +
      "}\n";
    writeFileSync(join(path, label + ".json"), body, { flag: "wx" });
  }
  save(join(path, "index.json"), index);
  return replayArchive(path, experiment);
}
export function replayArchive(path: string, experiment?: Experiment) {
  const index = read<Index>(join(path, "index.json"));
  ensure(index.format === 1 && index.batches.length > 0, "Empty archive");
  if (index.probe) checkProbe(index.probe);
  const seen = new Set<string>(),
    recordings = new Set<string>();
  let charge = index.probe?.charge ?? 0;
  const rows: Result[] = [],
    batches: Batch[] = [];
  for (const { label, hash } of index.batches) {
    ensure(
      isLabel(label) && !seen.has(label) && label !== index.probe?.label,
      "Invalid or duplicate label",
    );
    seen.add(label);
    const batch = read<Batch>(join(path, label + ".json"));
    ensure(
      digest(batch) === hash && batch.manifest.design.label === label,
      "Archive checksum changed for " + label,
    );
    for (const row of experiment ? verifyBatch(batch, experiment) : verify(batch)) {
      ensure(!recordings.has(row.entry.rawHash), "Duplicate workflow trace");
      recordings.add(row.entry.rawHash);
      rows.push(row);
    }
    charge += batch.charge;
    batches.push(batch);
  }
  ensure(index.charge === charge, "Archive sum mismatch");
  return { rows, index, batches };
}
