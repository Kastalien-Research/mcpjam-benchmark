import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { responses } from "../agent.ts";
import { Budget, cumulativeCap, money, spend } from "../budget.ts";
import { digest, ensure, save } from "../core.ts";
import { secret } from "../credentials.ts";
import { Gateway, exaBackend } from "../live/gateway.ts";
import { design, local } from "./batch.ts";
import { archivePages } from "./sources.ts";
import { summarizeRaw } from "./record.ts";
import { runWorkflow } from "./trial.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    label: { type: "string" },
    seed: { type: "string", default: "source-v1" },
    round: { type: "string", default: "1" },
    "gcp-project": { type: "string" },
    "secret-version": { type: "string", default: "1" },
  },
});
async function main() {
  const [operation, suite] = positionals;
  ensure(
    positionals.length === 2 && ["run", "plan"].includes(operation),
    "Use plan|run SUITE [--label NAME] [--round 1|2|3]",
  );
  const label = values.label ?? "workflow-" + suite + "-" + Date.now();
  const d = design(label, suite, Number(values.round), values.seed);
  const prior = spend("runs");
  console.log(
    label,
    "·",
    d.jobs.length,
    "jobs · ceiling",
    money(d.cap),
    "· cumulative",
    money(prior.total),
    "including unresolved",
    money(prior.uncertain),
  );
  ensure(prior.total + d.cap <= cumulativeCap, "Cumulative spend limit");
  if (operation === "plan") return;
  const project = values["gcp-project"],
    pin = values["secret-version"];
  const openai = await secret("OPENAI_API_KEY", project, pin),
    exa = await secret("EXA_API_KEY", project, pin);
  const dir = "runs/" + label,
    budget = new Budget("runs", label, d.cap);
  try {
    mkdirSync(dir, { mode: 0o700 });
    const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    save(dir + "/manifest.json", {
      design: d,
      date: new Date().toISOString(),
      revision,
      node: process.version,
    });
    const infer = responses(openai, budget);
    for (const job of d.jobs) {
      const before = budget.bills.length,
        started = new Date().toISOString();
      const gateway = new Gateway(exaBackend(exa, archivePages), budget, archivePages);
      const trial = await runWorkflow(job, label, infer, gateway);
      const bills = budget.bills.slice(before),
        file = dir + "/" + job.id;
      const raw = { job, trial, started, bills, hash: digest(trial) };
      const text = JSON.stringify(raw);
      ensure(!text.includes(openai) && !text.includes(exa), "Credential reflected");
      save(file + ".json", raw);
      const { entry, scored, sdk } = summarizeRaw(raw, label);
      save(file + ".grade.json", scored);
      save(file + ".inspector.json", sdk);
      console.log(
        job.id,
        scored.pass ? "PASS" : "FAIL",
        scored.fields.filter((f) => f.ref).length + " IDs",
        entry.usage.input + " in",
        entry.usage.output + " out",
        money(entry.charge),
        scored.issues.slice(0, 4).join(", "),
      );
    }
    save(dir + "/complete.json", { charge: budget.total, finish: new Date().toISOString() });
    local(label);
    console.log("Verified all local records, grades, costs and SDK exports.");
  } finally {
    budget.close();
    console.log(label, "·", money(budget.total), "· cumulative", money(spend("runs").total));
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
