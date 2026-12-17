import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { join } from "node:path";
import { responses, usage } from "./agent.ts";
import { Budget, firstCap, cumulativeCap, money, spend, limits, rates } from "./budget.ts";
import { digest, ensure, save } from "./core.ts";
import { secret } from "./credentials.ts";
import { inspector } from "./inspector.ts";
import { plan } from "./plan.ts";
import { recoveryTrial, scoreRecovery } from "./recovery/trial.ts";
import { liveTrial } from "./live/trial.ts";
import { scoreLive } from "./live/grade.ts";
import { exaBackend, Gateway } from "./live/gateway.ts";

const {
  values,
  positionals: [mode, suite = "smoke", ...extra],
} = parseArgs({
  allowPositionals: true,
  options: {
    "gcp-project": { type: "string" },
    "secret-version": { type: "string", default: "1" },
    seed: { type: "string", default: "pilot-1" },
    label: { type: "string" },
  },
});
const root = "runs";
const seed = values.seed;
const label = values.label ?? suite + "-" + Date.now();
function revision() {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "unknown";
  }
}
async function main() {
  ensure(
    extra.length === 0 && ["plan", "run"].includes(mode),
    "Usage: npm run bench -- plan|run smoke|live|lumen|expand|recovery|transient|earlier|generations [--seed NAME] [--label NAME] [--gcp-project ID]",
  );
  ensure(
    [seed, label].every((s) => /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/.test(s)),
    "Bad seed or label",
  );
  const jobs = plan(suite, seed);
  const cap = jobs.reduce((s, j) => s + j.cap, 0);
  const prior = spend(root);
  console.log(
    `${suite} · ${jobs.length} trial(s), maximum ${money(cap)}. Ledger ${money(prior.total)} including ${money(prior.uncertain)} unresolved.${mode === "plan" ? " No API calls." : ""}`,
  );
  ensure(cap <= firstCap && cap + prior.total <= cumulativeCap, "Plan over financial limits");
  if (mode === "plan") return;
  const project = values["gcp-project"],
    version = values["secret-version"];
  const apiKey = await secret("OPENAI_API_KEY", project, version);
  const exaKey = jobs.some((j) => j.kind === "live")
    ? await secret("EXA_API_KEY", project, version)
    : undefined;
  const dir = join(root, label);
  const budget = new Budget(root, label, cap);
  try {
    mkdirSync(dir, { mode: 0o700 });
    const date = new Date().toISOString();
    save(join(dir, "manifest.json"), {
      date,
      suite,
      recoveryGrader: 2,
      seed,
      jobs,
      limits,
      rates,
      cap,
      revision: revision(),
      node: process.version,
    });
    const infer = responses(apiKey, budget);
    for (const job of jobs) {
      const before = budget.bills.length;
      const started = new Date().toISOString();
      const trial =
        job.kind === "recovery"
          ? await recoveryTrial(job.cond, job.model, infer)
          : await liveTrial(job.cond, job.model, infer, new Gateway(exaBackend(exaKey!), budget));
      const { trace } = trial;
      const bills = budget.bills.slice(before);
      const charge = bills.reduce((s, b) => s + b.amount, 0);
      const file = join(dir, job.id);
      ensure(
        ![apiKey, exaKey].some((k) => k && JSON.stringify(trial).includes(k)),
        "Credential leak prevented",
      );
      save(file + ".json", { job, started, trial, bills, hash: digest(trial) });
      ensure(charge <= job.cap, "Trial charge exceeded ceiling");
      if (trace.status === "invalid") throw new Error("Invalid trial " + job.id + " · " + trace.reason);
      const grade = trial.kind === "recovery" ? scoreRecovery(trial) : scoreLive(trial);
      save(file + ".grade.json", grade);
      save(file + ".inspector.json", inspector(job.id, trace, grade));
      const u = usage(trace.turns);
      console.log(
        `${job.id} ${grade.pass ? "PASS" : grade.semantic ? "VALUES ONLY" : "FAIL"} ${u.input} in, ${u.output} out, ${money(charge)} ${grade.issues.slice(0, 3).join(", ")}`,
      );
    }
    save(join(dir, "complete.json"), { finish: new Date().toISOString(), charge: budget.total });
  } finally {
    budget.close();
    console.log(`${dir} · batch ${money(budget.total)}, cumulative ${money(spend(root).total)}`);
  }
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Run failed");
  process.exitCode = 1;
});
