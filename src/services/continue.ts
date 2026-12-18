import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { responses } from "../agent.ts";
import { Budget, limits, money, spend, USD } from "../budget.ts";
import { digest, elapsed, ensure, now, read, save } from "../core.ts";
import { secret } from "../credentials.ts";
import { isLabel } from "../local.ts";
import { sheet } from "../passages/metrics.ts";
import {
  continuationPlan,
  prefixFor,
  projectTurn,
  verifyTurn,
  type Attempt,
  type Proof,
} from "./continuation.ts";

const {
  values: v,
  positionals: [op = "replay"],
} = parseArgs({
  allowPositionals: true,
  options: {
    label: { type: "string", default: "one-turn" },
    dir: { type: "string", default: "evidence/services" },
    file: { type: "string", default: "evidence/services-continuation.json" },
    "gcp-project": { type: "string" },
    "secret-version": { type: "string", default: "1" },
    csv: { type: "boolean" },
  },
});
type Summary = { plan: string; proofs: Proof[]; held: number; settled: number };

async function main() {
  ensure(
    ["plan", "run", "archive", "replay"].includes(op) && isLabel(v.label),
    "Use plan, run, archive or replay",
  );
  const { jobs, ceiling, hash } = continuationPlan(v.dir);
  if (op === "plan") {
    console.log(
      jobs.length,
      "single-turn continuations, cap",
      money(ceiling),
      "cumulative",
      money(spend("runs").total),
    );
    return;
  }
  let summary: Summary;
  if (op === "replay") {
    const saved = read<{ summary: Summary; hash: string }>(v.file);
    ensure(saved.hash === digest(saved.summary), "Changed continuation evidence");
    summary = saved.summary;
  } else {
    const dir = join("runs", v.label),
      manifest = join(dir, "plan.json");
    const receipts: Proof[] = [];
    const file = (i: number) => join(dir, i + ".json");
    const history = spend("runs", v.label);
    if (existsSync(dir)) {
      ensure(read<{ hash: string }>(manifest).hash === hash, "Changed continuation plan");
      for (const [i, j] of jobs.entries()) {
        if (!existsSync(file(i))) break;
        const record = read<{ attempt: Attempt; hash: string }>(file(i));
        ensure(digest(record.attempt) === record.hash, "Changed receipt");
        const proof = projectTurn(j, record.attempt);
        verifyTurn(j, proof);
        receipts.push(proof);
      }
    } else ensure(!history.total, "Missing earlier receipts");
    const remaining = jobs.slice(receipts.length);
    const cap = remaining.reduce((s, r) => s + r.cap, 0);
    ensure(
      history.total + cap <= ceiling &&
        remaining.every((_, i) => !existsSync(file(receipts.length + i))),
      "Gap or budget conflict",
    );
    if (op === "run" && remaining.length) {
      const key = await secret("OPENAI_API_KEY", v["gcp-project"], v["secret-version"]);
      const b = new Budget("runs", v.label, cap);
      try {
        ensure(digest(spend("runs", v.label)) === digest(history), "Continuation ledger changed");
        if (!existsSync(dir)) {
          mkdirSync(dir, { mode: 0o700 });
          save(manifest, { hash, started: new Date().toISOString() });
        }
        const infer = responses(key, b);
        for (const j of remaining) {
          const { req } = prefixFor(j);
          const start = now();
          const reply = await infer(req, j.allowance, limits.ms - j.target.entry.ms);
          const attempt = { reply, ms: elapsed(start), requestHash: digest(req) };
          ensure(!JSON.stringify(attempt).includes(key), "Credential reflected");
          save(file(receipts.length), { attempt, hash: digest(attempt) });
          const proof = projectTurn(j, attempt);
          const r = verifyTurn(j, proof);
          receipts.push(proof);
          console.log(r.label, r.trial, r.outcome, r.issues.slice(0, 78));
        }
      } finally {
        b.close();
      }
    }
    const ledger = spend("runs", v.label);
    summary = { plan: hash, proofs: receipts, held: ledger.uncertain, settled: ledger.settled };
  }
  const { proofs, held, settled } = summary;
  ensure(
    summary.plan === hash &&
      jobs.length === proofs.length &&
      new Set(proofs.map((p) => p.response)).size === jobs.length,
    "Incomplete or duplicate response",
  );
  const rows = jobs.map((j, i) => verifyTurn(j, proofs[i]));
  ensure(
    rows.reduce((s, r) => s + Math.round(r.chargeUSD * USD), 0) === settled &&
      Number.isSafeInteger(held) &&
      held >= 0 &&
      settled + held <= ceiling,
    "Unreconciled extension",
  );
  if (op === "archive") save(v.file, { summary, hash: digest(summary) });
  if (v.csv) return process.stdout.write(sheet(rows));
  console.log("Verified", rows.length, "continuations, settled", money(settled), "held", money(held));
  for (const [path, g] of Map.groupBy(rows, (r) => r.channel)) {
    console.log(
      path,
      g.length,
      Array.from(
        Map.groupBy(g, (r) => r.outcome),
        ([k, v]) => k + " " + v.length,
      ).join(" · "),
    );
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
