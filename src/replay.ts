import { parseArgs } from "node:util";
import { archive, checkLocal, replay } from "./archive.ts";
import { money } from "./budget.ts";
import { ensure } from "./core.ts";
import { projectBatch, verifyBatch, type Scored } from "./evidence.ts";
import { csv, metrics, summarize } from "./metrics.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    dir: { type: "string", default: "evidence" },
    local: { type: "string" },
    example: { type: "string" },
    archive: { type: "boolean", default: false },
    csv: { type: "boolean", default: false },
    summary: { type: "boolean", default: false },
  },
});
async function main() {
  const show = (rows: Scored[]) => {
    if (values.csv) {
      process.stdout.write(csv(metrics(rows)));
      return;
    }
    if (values.example) {
      const row = rows.find((row) => row.label + "/" + row.e.id === values.example);
      ensure(row, "Unknown example. Use batch/trial.");
      console.log(JSON.stringify(row, null, 2));
      return;
    }
    if (values.summary)
      for (const [label, examples] of Map.groupBy(rows, (r) => r.label)) {
        console.log("\n" + label);
        summarize(metrics(examples));
      }
  };
  if (values.local) {
    if (!values.csv && !values.example && !values.summary) return checkLocal(values.local);
    return show(verifyBatch(projectBatch(values.local)));
  }
  ensure(!positionals.length || values.archive, "Use --local for a private batch");
  const r = values.archive
    ? await archive(values.dir, positionals)
    : replay(values.dir, !values.example && !values.csv && !values.summary);
  show(r.rows);
  if (values.csv || values.example) return;
  console.log(
    `Verified ${r.rows.length} assignments in ${r.index.batches.length} batches. Recorded cost ${money(r.index.charge)} including ${r.index.sources.length} capture(s). No inference or paid search.`,
  );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
