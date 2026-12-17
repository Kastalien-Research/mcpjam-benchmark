import { parseArgs } from "node:util";
import { archive, checkLocal, replay } from "./archive.ts";
import { money } from "./budget.ts";
import { ensure } from "./core.ts";
import { projectBatch, verifyBatch, type Scored } from "./evidence.ts";
import { blocks, csv, metrics, summarize } from "./metrics.ts";
import { explain } from "./explain.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    dir: { type: "string", default: "evidence" },
    local: { type: "string" },
    example: { type: "string" },
    explain: { type: "string" },
    archive: { type: "boolean", default: false },
    csv: { type: "boolean", default: false },
    summary: { type: "boolean", default: false },
  },
});
async function main() {
  const outputs = [values.csv, values.example, values.explain, values.summary].filter(Boolean);
  ensure(outputs.length <= 1, "Choose just one output format");
  ensure(
    !values.local || (!values.archive && !positionals.length),
    "Use --local with one private batch",
  );
  const show = (rows: Scored[]) => {
    if (values.csv) {
      process.stdout.write(csv(metrics(rows)));
      return;
    }
    const selected = values.example ?? values.explain;
    if (selected) {
      const row = rows.find((row) => row.label + "/" + row.e.id === selected);
      ensure(row, "Unknown example. Use batch/trial.");
      console.log(values.explain ? explain(row) : JSON.stringify(row, null, 2));
      return;
    }
    if (values.summary && !values.archive && positionals.length) {
      console.log("Selected batches · " + positionals.join(", "));
      return summarize(metrics(blocks(rows, positionals)));
    }
    if (values.summary)
      for (const [label, examples] of Map.groupBy(rows, (r) => r.label)) {
        console.log("\n" + label);
        summarize(metrics(examples));
      }
  };
  if (values.local) {
    if (!outputs.length) return checkLocal(values.local);
    return show(verifyBatch(projectBatch(values.local)));
  }
  ensure(!positionals.length || values.archive || values.summary, "Use --local for a private batch");
  const r = values.archive
    ? await archive(values.dir, positionals)
    : replay(values.dir, !outputs.length);
  show(r.rows);
  if (values.csv || values.example || values.explain || (values.summary && positionals.length)) return;
  console.log(
    `Verified ${r.rows.length} assignments in ${r.index.batches.length} batches. Recorded cost ${money(r.index.charge)} including ${r.index.sources.length} capture(s). No inference or paid search.`,
  );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
