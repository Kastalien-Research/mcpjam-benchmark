import { parseArgs } from "node:util";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { money } from "../budget.ts";
import { digest, ensure, read, save } from "../core.ts";
import { isLabel } from "../local.ts";
import { buildArchive, replayArchive, accounting } from "../passages/archive.ts";
import { localBatch, verifyBatch } from "../passages/batch.ts";
import { explain } from "../passages/explain.ts";
import { sheet } from "../passages/metrics.ts";
import { observations, pairs, tables } from "./metrics.ts";
import { config, providers } from "./providers.ts";
import { experiment, paired, study } from "./study.ts";
import type { Exchange, Wire } from "../live/gateway.ts";
import { authorize } from "./meter.ts";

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
function verifyProbe(checks: Probe) {
  ensure(checks.length === providers.length, "Preflight service count");
  return checks.reduce((total, r, i) => {
    const c = config[providers[i]];
    ensure(
      r.provider === providers[i] &&
        r.version === c.version &&
        r.records.length === 2 &&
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
          record.cost <= 16_000_000 &&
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
    archive: { type: "boolean" },
    dir: { type: "string", default: "evidence/services" },
    csv: { type: "boolean" },
    tables: { type: "boolean" },
    probe: { type: "string" },
    explain: { type: "string" },
    example: { type: "string" },
  },
});
function main() {
  ensure(!v.local || !v.archive, "Choose local or archive");
  ensure([v.tables, v.csv, v.explain, v.example].filter(Boolean).length <= 1, "Choose one output");
  ensure(
    v.local || v.archive
      ? labels.length > 0 && labels.every(isLabel) && labels.length === new Set(labels).size
      : !labels.length && !v.probe,
    "Use distinct local labels with --local or --archive",
  );
  const checked = join(v.dir, "preflight.json");
  const checks = v.probe
    ? probe(v.probe)
    : !v.local && !v.archive && existsSync(checked)
      ? read<Probe>(checked)
      : undefined;
  const cost = checks ? verifyProbe(checks) : 0;
  const batches = v.local
    ? labels.map((l) => localBatch(l, experiment))
    : (v.archive ? buildArchive(v.dir, labels, undefined, experiment) : replayArchive(v.dir, experiment))
        .batches;
  if (v.archive && checks) save(checked, checks);
  const rows = batches.flatMap((b) => verifyBatch(b, experiment));
  const obs = observations(rows, batches),
    ps = pairs(obs);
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
    console.log(study(j).workspace.names.join(", ") + " · " + j.channel);
    if (j.task === "runtime")
      console.log(study(j).questions[0].split("For this audit, ")[1]?.split("You may also")[0]);
    console.log(explain(x));
    console.log("Upstream attempts including local denials\n" + details.join("\n"));
    return;
  }
  if (v.csv) return process.stdout.write(sheet(obs));
  if (v.tables) return process.stdout.write(tables(obs));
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
}
try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : "Unable to replay");
  process.exitCode = 1;
}
