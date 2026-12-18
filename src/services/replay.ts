import { parseArgs } from "node:util";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { firstCap, money, spend } from "../budget.ts";
import { digest, ensure, read, save } from "../core.ts";
import { isLabel } from "../local.ts";
import { buildArchive, replayArchive, accounting } from "../passages/archive.ts";
import { localBatch, verifyBatch } from "../passages/batch.ts";
import { explain } from "../passages/explain.ts";
import { sheet } from "../passages/metrics.ts";
import { requiresSearch } from "../passages/tasks.ts";
import { observations, pairs, tables } from "./metrics.ts";
import { results, checkSchedule } from "./measured.ts";
import { measuredTables } from "./measured-tables.ts";
import { config, providers } from "./providers.ts";
import { experiment, paired, study } from "./study.ts";
import type { Exchange, Wire } from "../live/gateway.ts";
import { authorize, maxRequest } from "./meter.ts";
import { checkCounts, targets, type Measurement } from "./admission.ts";
import { compareOrder, verifyOrder, type Order } from "./order.ts";
import { compareReplies, verifyReplies, type Checks } from "./fidelity.ts";

type Check = {
  p: string;
  version: string;
  records: {
    tool: string;
    hits: number;
    anchor: boolean;
    preserved: boolean;
    shown: boolean;
    error: boolean;
    bytes: number;
    status: number[];
  }[];
  exchanges: Exchange[];
  wire: Wire[];
};
function probe(label: string) {
  ensure(isLabel(label), "Unsafe probe label");
  return providers.map((p) => {
    const { probe: r, hash } = read<{ probe: Check; hash: string }>(join("runs", label, p + ".json"));
    ensure(
      digest(r) === hash &&
        r.p === p &&
        r.version === config[p].version &&
        r.wire.length === 2 &&
        r.exchanges.length === 2,
      "Mismatched preflight",
    );
    return {
      provider: p,
      version: r.version,
      hash,
      records: r.records.map((rec, i) => {
        const e = r.exchanges[i];
        ensure(
          rec.tool === r.wire[i].call.name &&
            rec.status[0] === e.status &&
            e.cost <= authorize(p, e.path, e.body),
          "Preflight event mismatch",
        );
        return {
          ...rec,
          requestHash: digest([e.path, e.body]),
          responseHash: digest(e.response),
          wireHash: digest(r.wire[i].reply),
          basis: e.basis,
          cost: e.cost,
        };
      }),
    };
  });
}
type Probe = ReturnType<typeof probe>;
type Counts = { measures: Measurement[]; reserved: number };
function verifyProbe(checks: Probe) {
  ensure(checks.length === providers.length, "Preflight service count");
  return checks.reduce((total, r, i) => {
    const c = config[providers[i]];
    ensure(
      r.provider === providers[i] &&
        r.version === c.version &&
        r.records.length === 2 &&
        new Set(r.records.map((rec) => rec.tool)).size === 2 &&
        /^[a-f0-9]{64}$/.test(r.hash),
      "Preflight provider",
    );
    for (const record of r.records)
      ensure(
        c.names.includes(record.tool) &&
          record.status.length === 1 &&
          record.status[0] === 200 &&
          !record.error &&
          Number.isSafeInteger(record.cost) &&
          record.cost >= 0 &&
          record.cost <= maxRequest[r.provider] &&
          ["estimate", "reported"].includes(record.basis) &&
          [record.anchor, record.preserved, record.shown].every((v) => typeof v === "boolean") &&
          (!record.shown || record.preserved) &&
          (!record.preserved || record.anchor) &&
          Number.isSafeInteger(record.hits) &&
          record.hits >= 0 &&
          Number.isSafeInteger(record.bytes) &&
          record.bytes >= 0 &&
          [record.requestHash, record.responseHash, record.wireHash].every((s) =>
            /^[0-9a-f]{64}$/.test(s),
          ),
        "Invalid preflight operation",
      );
    return total + r.records.reduce((s, k) => s + k.cost, 0);
  }, 0);
}
const { positionals: labels, values: v } = parseArgs({
  allowPositionals: true,
  options: {
    local: { type: "boolean" },
    scheduled: { type: "boolean" },
    archive: { type: "boolean" },
    dir: { type: "string", default: "evidence/services" },
    csv: { type: "boolean" },
    tables: { type: "boolean" },
    probe: { type: "string" },
    counts: { type: "string" },
    admission: { type: "boolean" },
    fidelity: { type: "boolean" },
    order: { type: "boolean" },
    explain: { type: "string" },
    example: { type: "string" },
  },
});
function main() {
  ensure(!v.local || !v.archive, "Choose local or archive");
  ensure(
    [v.tables, v.csv, v.explain, v.example, v.admission, v.fidelity, v.order].filter(Boolean).length <=
      1,
    "Choose one output",
  );
  ensure(
    v.local || v.archive
      ? labels.length > 0 && labels.every(isLabel) && labels.length === new Set(labels).size
      : !labels.length && !v.probe && !v.counts,
    "Use distinct local labels with --local or --archive",
  );
  const checked = join(v.dir, "preflight.json");
  const checks = v.probe
    ? probe(v.probe)
    : !v.local && !v.archive && existsSync(checked)
      ? read<Probe>(checked)
      : undefined;
  const cost = checks ? verifyProbe(checks) : 0;
  const countFile = join(v.dir, "counts.json");
  ensure(!v.counts || isLabel(v.counts), "Invalid count label");
  const counts = v.counts
    ? read<Counts>(join("runs", v.counts, "summary.json"))
    : !v.local && !v.archive && existsSync(countFile)
      ? read<Counts>(countFile)
      : undefined;
  const fidelityFile = join(v.dir, "fidelity.json");
  let samples: Checks = v.local || v.archive ? [] : read<Checks>(fidelityFile);
  const orderFile = join(v.dir, "order.json");
  let order: Order = v.local || v.archive ? [] : read<Order>(orderFile);
  const checksum = () => digest({ checks, counts, samples, order });
  const archive = v.local
    ? undefined
    : v.archive
      ? buildArchive(v.dir, labels, undefined, experiment, (bs) => {
          const rs = bs.flatMap((b) => verifyBatch(b, experiment));
          const obs = observations(rs, bs);
          samples = compareReplies(rs, obs);
          order = compareOrder(rs, obs);
          return checksum();
        })
      : replayArchive(v.dir, experiment);
  if (archive) ensure(archive.index.supplementHash === checksum(), "Supplement checksum changed");
  const batches = archive?.batches ?? labels.map((l) => localBatch(l, experiment));
  if (v.archive && checks) save(checked, checks);
  const rows = archive?.rows ?? batches.flatMap((b) => verifyBatch(b, experiment));
  const measured = rows.some((r) => r.job.measured) ? results(batches) : undefined;
  if (v.scheduled) checkSchedule(batches, true);
  if (measured) ensure(!counts, "Integrated counts must not be mixed with the post hoc diagnostic");
  const obs = observations(rows, batches),
    ps = pairs(obs);
  if (v.local && v.fidelity) samples = compareReplies(rows, obs);
  const recovered = verifyReplies(rows, obs, samples);
  if (v.local && v.order) order = compareOrder(rows, obs);
  const comparisons = verifyOrder(rows, obs, order);
  if (v.archive) {
    save(fidelityFile, samples);
    save(orderFile, order);
  }
  if (counts) {
    const results = checkCounts(targets(rows, batches), counts.measures);
    ensure(
      Number.isSafeInteger(counts.reserved) &&
        counts.reserved <= firstCap &&
        counts.reserved >= results.reduce((s, r) => s + r.allowance, 0) &&
        (!v.counts || counts.reserved === spend("runs", v.counts).uncertain),
      "Wrong count reservation",
    );
    if (v.archive) save(countFile, counts);
    if (v.admission) return process.stdout.write(sheet(results));
    if (!v.csv && !v.tables && !v.example && !v.explain && !v.fidelity && !v.order) {
      console.log(
        "Separate count allowance",
        money(counts.reserved),
        "·",
        Array.from(
          Map.groupBy(results, (r) => r.outcome),
          ([id, g]) => id + " " + g.length,
        ).join(" · "),
      );
    }
  } else if (measured && v.admission) {
    if (!measured.counts.length) return;
    return process.stdout.write(sheet(measured.counts));
  } else ensure(!v.admission, "No count measurements");
  if (v.order) {
    ensure(comparisons.length > 0, "No matching raw responses");
    return process.stdout.write(sheet(comparisons));
  }
  if (v.fidelity) {
    ensure(recovered.length > 0, "No comparable main MCP results");
    return process.stdout.write(sheet(recovered));
  }
  if (v.explain || v.example) {
    const x = rows.find((r) => r.label + "/" + r.job.id === (v.explain ?? v.example));
    ensure(x, "Select a batch/trial from the CSV");
    if (v.example) return console.log(JSON.stringify(x, null, 2));
    const j = paired(x.job);
    const details = x.entry.pages.map(
      (p, i) =>
        "  " +
        (i + 1) +
        " · " +
        p.info!.operation +
        (p.info!.domainRestricted ? " (nodejs.org allowlist)" : "") +
        " · " +
        p.status +
        " · " +
        p.basis +
        " · " +
        money(p.cost),
    );
    console.log(
      j.provider +
        " · " +
        (j.channel === "mcp"
          ? "MCP · " + study(j).workspace.names.join(", ")
          : "direct API · JavaScript"),
    );
    if (requiresSearch(j.task))
      console.log(study(j).questions[0].split("For this audit, ")[1]?.split("You may also")[0]);
    console.log(explain(x));
    console.log("Upstream attempts including local denials\n" + details.join("\n"));
    return;
  }
  if (v.csv) return process.stdout.write(sheet(measured?.trials ?? obs));
  if (v.tables) return process.stdout.write(measured ? measuredTables(measured.trials) : tables(obs));
  const spending = accounting(batches, cost);
  console.log(
    "Verified " +
      obs.length +
      " assignments in " +
      batches.length +
      " batches · " +
      ps.length +
      " pairs · " +
      money(spending.settled) +
      " settled + " +
      money(spending.uncertain) +
      " reserved = " +
      money(spending.total) +
      (checks ? " including preflight" : "") +
      ". No paid calls.",
  );
  for (const [name, rs] of Map.groupBy(ps, (r) => r.api.cohort + " " + r.api.provider)) {
    const counts = ["both", "api", "mcp", "neither"].map((k) => rs.filter((r) => r.cell === k).length);
    console.log(
      name,
      "· " + rs.length + " pairs · both / API only / MCP only / neither",
      counts.join(" / "),
    );
  }
  if (measured)
    console.log(
      "Measured requests",
      measured.counts.length,
      "· confirmed",
      measured.counts.filter((c) => c.outcome === "executed").length,
      "· held for counts",
      money(measured.held),
    );
}
try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : "Unable to replay");
  process.exitCode = 1;
}
