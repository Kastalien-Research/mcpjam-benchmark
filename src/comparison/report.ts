import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ensure } from "../core.ts";
import { config } from "../services/providers.ts";
import { services } from "../terra/results.ts";
import { article, servicePage, names, advice } from "./brief.ts";
import { comparison, queueValue, recoveryValue, sum, type Results } from "./results.ts";

export function csv(rows: Record<string, unknown>[]) {
  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const field = (x: unknown) => {
    if (x === undefined) return "";
    const s = typeof x === "string" ? x : JSON.stringify(x);
    ensure(typeof x !== "string" || !/^[\s]*[=+@-]/.test(s), "Unsafe cell");
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return (
    [keys.map(field).join(","), ...rows.map((r) => keys.map((k) => field(r[k])).join(","))].join("\n") +
    "\n"
  );
}
export function pageData(r: Results) {
  const versions = Object.fromEntries(r.providerRows.map(({ p }) => [p, config[p].version]));
  return {
    ...r,
    names,
    services,
    advice,
    versions,
    queueValue: queueValue(r, 0),
    recoveryValue: recoveryValue(r, 0),
  };
}
export function html(r: Results) {
  const pattern = "<!--RESULTS-->";
  const template = readFileSync(new URL("./report.html", import.meta.url), "utf8");
  ensure(template.split(pattern).length === 2, "Missing report template marker");
  const blob = JSON.stringify(pageData(r)).replaceAll("<", "\\u003c");
  return template.replace(pattern, () => blob);
}
export function files(r: Results) {
  const reports: Record<string, string> = {
    "README.md": article(r),
    "index.html": html(r),
    "results.json": JSON.stringify(r, null, 2) + "\n",
    "inventory.csv": csv(
      r.live.map(({ claims, fields, ...x }) => ({
        ...x,
        version: config[x.provider].version,
        grounded: sum(claims, (c) => Number(c.grounded)),
        ready: sum(fields, (c) => Number(c.ready)),
        reused: sum(fields, (c) => Number(c.reused)),
        usd: x.total / 1e9,
      })),
    ),
    "claims.csv": csv(
      r.live.flatMap(({ provider, channel, round, trace, claims }) =>
        claims.map((c) => ({ provider, channel, round, trace, ...c })),
      ),
    ),
    "queue.csv": csv(
      r.queue.map(({ index, ...q }) => ({
        list: index + 1,
        cutoff: r.threshold,
        ...q,
        originalScores: r.scores[index],
        usd: q.inference / 1e9,
      })),
    ),
    "audit.csv": csv(
      r.audits.map(({ canonical, embedded, searchID, rank, ...z }) => ({
        ...z,
        firstURL: canonical.pass,
        secondURL: embedded.pass,
        idAvailable: searchID.available,
        idCorrect: searchID.pass,
        idAbstained: searchID.abstained,
        scoreChecks: rank,
        usd: z.inference / 1e9,
      })),
    ),
    "recovery.csv": csv(
      r.recovery.map(({ fields, recovery, ...v }) => ({
        ...v,
        ...recovery,
        fields,
        usd: v.inference / 1e9,
      })),
    ),
    "history.csv": csv(r.history),
    "openings.csv": csv(r.firstTurns),
    "deliveries.csv": csv(r.deliveries),
    "batches.csv": csv(r.bill.map((x) => ({ ...x, usd: x.charge / 1e9 }))),
  };
  for (const row of r.providerRows) reports[row.p + ".md"] = servicePage(r, row);
  return reports;
}
if (import.meta.main) {
  const op = process.argv[2];
  ensure(op === undefined || op === "write", "Choose write or omit for verification");
  const dir = "reports/comparison";
  const r = comparison();
  if (op) mkdirSync(dir, { recursive: true });
  const generated = files(r);
  for (const [name, body] of Object.entries(generated)) {
    const path = join(dir, name);
    if (op) writeFileSync(path, body);
    else ensure(readFileSync(path, "utf8") === body, "Report differs from replay at " + path);
  }
  console.log(
    op ? "Built" : "Verified",
    Object.keys(generated).length,
    "reports from",
    r.live.length,
    "live attempts,",
    r.audits.length,
    "support tasks,",
    r.queue.length,
    "queue handoffs and",
    r.recovery.length,
    "continuations.",
  );
  console.log("Ledger USD", sum(r.bill, (x) => x.charge) / 1e9, "· evidence", r.stamp);
}
