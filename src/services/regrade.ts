import { parseArgs } from "node:util";
import { save, digest, read, ensure } from "../core.ts";
import { sheet } from "../passages/metrics.ts";
import { projectAudit, verifyAudit, type LiteralAudit } from "./literal-audit.ts";

const { values: v } = parseArgs({
  options: {
    export: { type: "string" },
    csv: { type: "boolean" },
    file: { type: "string", default: "evidence/services-literal.json" },
  },
});
const verified = v.export ? undefined : read<{ hash: string; audit: LiteralAudit }>(v.file);
const audit = verified?.audit ?? projectAudit();
const hash = digest(audit);
if (verified) ensure(hash === verified.hash, "Changed literal audit");
const records = verifyAudit(audit);
if (v.export) save(v.export, { hash, audit });
if (v.csv) process.stdout.write(sheet(records));
else
  for (const [name, g] of Map.groupBy(records, (r) => r.cohort)) {
    console.log(
      name,
      g.length,
      "jobs · additional claims",
      g.reduce((s, r) => s + r.after - r.before, 0),
      "· newly passing",
      g
        .filter((r) => r.revised > r.original)
        .map((r) => r.label + "/" + r.trial)
        .join(", ") || "none",
    );
  }
