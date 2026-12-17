import { parseArgs } from "node:util";
import { archive, checkLocal, replay } from "./archive.ts";
import { money } from "./budget.ts";
import { ensure } from "./core.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    dir: { type: "string", default: "evidence" },
    local: { type: "string" },
    example: { type: "string" },
    archive: { type: "boolean", default: false },
  },
});
async function main() {
  if (values.local) return checkLocal(values.local);
  ensure(!positionals.length || values.archive, "Use --local for a private batch");
  const r = values.archive
    ? await archive(values.dir, positionals)
    : replay(values.dir, !values.example);
  if (values.example) {
    const row = r.rows.find((row) => row.label + "/" + row.e.id === values.example);
    ensure(row, "Unknown example. Use batch/trial.");
    console.log(JSON.stringify(row, null, 2));
    return;
  }
  console.log(
    `Verified ${r.rows.length} assignments in ${r.index.batches.length} batches. Recorded cost ${money(r.index.charge)} including ${r.index.sources.length} capture(s). No inference or paid search.`,
  );
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
