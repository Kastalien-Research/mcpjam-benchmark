import { deliverySummary } from "./delivery.ts";
import { parseArgs } from "node:util";
import { ensure } from "../core.ts";
import { money } from "../budget.ts";
import { accounting, buildArchive, replayArchive } from "./archive.ts";
import { verify, local } from "./batch.ts";
import { data, sheet, sum, differences, series } from "./metrics.ts";
import { report } from "./report.ts";
import { explain } from "./explain.ts";
import { modes } from "./plan.ts";

const { positionals, values: v } = parseArgs({
  allowPositionals: true,
  options: {
    dir: { type: "string", default: "evidence/passages" },
    local: { type: "boolean" },
    archive: { type: "boolean" },
    probe: { type: "string" },
    csv: { type: "boolean" },
    tables: { type: "boolean" },
    delivery: { type: "boolean" },
    explain: { type: "string" },
    example: { type: "string" },
  },
});
function main() {
  ensure(!(v.archive && v.local) && (!v.probe || v.archive), "A probe belongs to a new archive");
  ensure(
    [v.csv, v.tables, v.example, v.explain, v.delivery].filter(Boolean).length <= 1,
    "Choose one output format",
  );
  const load = () => {
    if (v.local) {
      ensure(
        positionals.length && new Set(positionals).size === positionals.length,
        "Give distinct private batch labels",
      );
      const batches = positionals.map(local);
      return {
        batches,
        rows: batches.flatMap(verify),
        index: { probe: undefined },
      };
    }
    ensure(v.archive || !positionals.length, "Use --local for private batches");
    return v.archive ? buildArchive(v.dir, positionals, v.probe) : replayArchive(v.dir);
  };
  const { batches, rows, index } = load();
  if (v.example || v.explain) {
    const selected = rows.find((r) => r.label + "/" + r.job.id === (v.example ?? v.explain));
    ensure(selected, "Use batch/trial");
    console.log(v.explain ? explain(selected) : JSON.stringify(selected, null, 2));
    return;
  }
  if (v.delivery) {
    const cohorts = new Map(batches.map((b) => [b.manifest.design.label, b.manifest.design.suite]));
    const cohort = (suite: string) =>
      ["first", "second"].includes(suite) ? "primary" : suite.startsWith("earlier") ? "earlier" : suite;
    const by = Map.groupBy(rows, (r) => cohort(cohorts.get(r.label)!));
    return console.log(
      JSON.stringify(
        Object.fromEntries(
          [...by].map(([k, v]) => [
            k,
            {
              total: deliverySummary(v),
              byPath: Object.fromEntries(
                [...Map.groupBy(v, (r) => r.job.channel + "/" + r.job.mode)].map(([key, rs]) => [
                  key,
                  deliverySummary(rs),
                ]),
              ),
            },
          ]),
        ),
        null,
        2,
      ),
    );
  }
  const rs = data(rows, batches);
  if (v.csv) return process.stdout.write(sheet(rs));
  if (v.tables) return process.stdout.write(report(rs));
  const spend = accounting(batches, index.probe?.charge);
  console.log(
    "Verified " +
      rows.length +
      " assignments in " +
      batches.length +
      (batches.length === 1 ? " batch · " : " batches · ") +
      money(spend.settled) +
      " settled + " +
      money(spend.uncertain) +
      " reserved = " +
      money(spend.total) +
      " including any source check and interruptions. No paid calls.",
  );
  for (const b of batches)
    if (b.resumes?.length) {
      const r = b.resumes.at(-1)!;
      if (!r.settledOverhead && !r.uncertain) continue;
      console.log(
        b.manifest.design.label,
        "· interruption costs outside the assignments ·",
        money(r.settledOverhead),
        "settled ·",
        money(r.uncertain),
        "reserved",
      );
    }
  for (const [name, block] of Map.groupBy(rs, series)) {
    console.log(
      "\n" + name + " · " + block[0].model + " · " + new Set(block.map((r) => r.task)).size + " tasks",
    );
    for (const [path, cells] of Map.groupBy(block, (r) => r.channel)) {
      for (const mode of modes) {
        const g = cells.filter((r) => r.mode === mode);
        console.log(
          path,
          mode,
          sum(g, "strict") +
            "/" +
            g.length +
            " strict · " +
            sum(g, "supported") +
            "/" +
            sum(g, "required") +
            " fields · " +
            sum(g, "refs") +
            " ID attempts · " +
            sum(g, "answerTokens") +
            " answer tokens · $" +
            sum(g, "totalUSD").toFixed(6),
        );
      }
      const d = differences(cells, "mode", "plain", "point");
      console.log(
        path,
        "plain → point ·",
        d.both,
        "both,",
        d.gained,
        "gained,",
        d.lost,
        "lost,",
        d.neither,
        "neither",
      );
    }
  }
}
try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : "Replay failed");
  process.exitCode = 1;
}
