import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { current, money, searchCap } from "./budget.ts";
import { digest, ensure, read, save } from "./core.ts";
import { projectBatch, verifyBatch, type Batch, type Scored } from "./evidence.ts";
import { isLabel, verifyLocal } from "./local.ts";
import { fixture, type Capture } from "./omission/capture.ts";
import { probe } from "./omission/probe.ts";

type Snapshot = {
  format: 1;
  batches: { label: string; sha256: string }[];
  sources: { label: string; date: string; charge: number; probe: Awaited<ReturnType<typeof probe>> }[];
  charge: number;
};

export async function archive(dir: string, labels: string[]) {
  ensure(
    labels.length > 0 && labels.every(isLabel) && new Set(labels).size === labels.length,
    "Give unique completed local batch names",
  );
  ensure(!existsSync(dir), "Choose a new output directory");
  const index: Snapshot = { format: 1, batches: [], sources: [], charge: 0 };
  const data = labels.map((label) => projectBatch(label));
  const captures = new Set(data.flatMap((b) => (b.manifest.capture ? [b.manifest.capture] : [])));
  for (const label of captures) {
    const c = read<Capture>(join("runs", label, "capture.json"));
    const f = fixture(c);
    const result = await probe(c);
    ensure(result.source === f.hash && c.exchange.cost <= searchCap, "Unexpected fixture");
    index.sources.push({ label, date: c.date, charge: c.exchange.cost, probe: result });
    index.charge += c.exchange.cost;
  }
  mkdirSync(dir, { recursive: true });
  for (const b of data) {
    index.batches.push({ label: b.label, sha256: digest(b) });
    index.charge += b.charge;
    // One compact row per trial. Only project the evidence required by the
    // frozen graders. Do not republish pages, full Exa replies or request IDs.
    const { examples, ...header } = b;
    const content =
      JSON.stringify(header).slice(0, -1) +
      ',\n"examples":[\n' +
      examples.map((r) => JSON.stringify(r)).join(",\n") +
      "\n]}\n";
    writeFileSync(join(dir, b.label + ".json"), content, { flag: "wx" });
  }
  save(join(dir, "index.json"), index);
  return replay(dir);
}

export function replay(dir: string, verbose = false) {
  const index = read<Snapshot>(join(dir, "index.json"));
  ensure(index.format === 1 && index.batches.length > 0, "Missing evidence");
  const rows: Scored[] = [];
  const seen = new Set<string>();
  const sources = new Map(index.sources.map((s) => [s.label, s]));
  ensure(
    sources.size === index.sources.length &&
      index.sources.every(
        (s) =>
          isLabel(s.label) && Number.isSafeInteger(s.charge) && s.charge >= 0 && s.charge <= searchCap,
      ),
    "Invalid capture list",
  );
  const used = new Set<string>();
  const originLabels = new Map<string, string>();
  let sum = index.sources.reduce((s, c) => s + c.charge, 0);
  for (const { label, sha256 } of index.batches) {
    ensure(isLabel(label) && !seen.has(label), "Repeated or invalid batch");
    seen.add(label);
    const batch = read<Batch>(join(dir, label + ".json"));
    ensure(digest(batch) === sha256 && batch.label === label, "Evidence checksum mismatch for " + label);
    const trials = verifyBatch(batch);
    if (batch.manifest.from) originLabels.set(label, batch.manifest.from);
    for (const { e } of trials)
      if (e.proof.kind === "omission") {
        const src = sources.get(batch.manifest.capture ?? "");
        ensure(src?.probe.source === e.proof.packet.hash, "Unmatched frozen response");
        used.add(src.label);
      }
    rows.push(...trials);
    sum += batch.charge;
    if (verbose) {
      const passed = trials.filter((r) => r.grade.pass).length;
      const delta = trials.filter((r) => r.grade.pass !== r.original.pass).length;
      const forks = trials.filter((r) => r.e.proof.kind === "omission").length;
      console.log(
        label.padEnd(18),
        money(batch.charge),
        passed + "/" + trials.length,
        forks ? `(${forks} forks require all three answers)` : delta ? `(${delta} revised)` : "",
      );
    }
  }
  ensure(used.size === sources.size, "Unused capture");
  const tables = new Map<string, string>();
  for (const row of rows) {
    if (row.e.proof.kind !== "citations" || row.job.kind !== "citations") continue;
    const { source, indexHash, ids, available } = row.e.proof.packet,
      arm = row.job.cond.origin;
    ensure(
      rows.some(
        (r) =>
          r.label === originLabels.get(row.label) &&
          r.e.rawHash === source &&
          r.job.kind === "live" &&
          r.job.model === current &&
          r.job.cond.task === "python" &&
          r.job.cond.channel === arm,
      ),
      "Missing reference source trace",
    );
    const fingerprint = digest([indexHash, ids, available]);
    ensure(
      !tables.has(source) || tables.get(source) === fingerprint,
      "Different passage tables for one source",
    );
    tables.set(source, fingerprint);
  }
  ensure(sum === index.charge, "Archive cost mismatch");
  return { index, rows };
}

export function checkLocal(label: string) {
  const { rows, complete } = verifyLocal(label);
  const revised = rows.filter((r) => r.grade.pass !== r.original.pass);
  console.log(
    `${label} · ${rows.length} raw traces, costs, original grades and Inspector exports verified, ${money(complete.charge)}. ${revised.length} revised grade(s).`,
  );
  for (const { raw, grade } of rows)
    console.log(raw.job.id, grade.pass ? "PASS" : "FAIL", grade.issues.slice(0, 3).join(", "));
}
