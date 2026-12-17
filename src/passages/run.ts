import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { responses } from "../agent.ts";
import { Budget, cumulativeCap, money, spend } from "../budget.ts";
import { digest, ensure, save } from "../core.ts";
import { secret } from "../credentials.ts";
import { Gateway, exaBackend } from "../live/gateway.ts";
import { design, local, prefix, pending, interruptions, type Resume } from "./batch.ts";
import { archivePages } from "./sources.ts";
import { summarizeRaw } from "./record.ts";
import { runWorkflow } from "./trial.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    label: { type: "string" },
    interruption: { type: "string" },
    seed: { type: "string", default: "source-v1" },
    round: { type: "string", default: "1" },
    "gcp-project": { type: "string" },
    "secret-version": { type: "string", default: "1" },
  },
});
async function main() {
  const [operation, suite] = positionals;
  ensure(
    positionals.length === 2 && ["run", "plan", "resume"].includes(operation),
    "Use plan|run|resume SUITE [--label NAME] [--round 1|2|3]",
  );
  const label = values.label ?? "workflow-" + suite + "-" + Date.now();
  const d = design(label, suite, Number(values.round), values.seed);
  const dir = "runs/" + label;
  const reason = interruptions.find((r) => r === values.interruption);
  ensure(
    operation === "resume"
      ? values.label && reason && !existsSync(dir + "/complete.json")
      : !values.interruption,
    "Resume requires an incomplete named batch and --interruption " + interruptions.join("|"),
  );
  const checkpoint = operation === "resume" ? prefix(label, "runs", reason === "export") : undefined;
  if (checkpoint)
    ensure(
      digest(checkpoint.manifest.design) === digest(d),
      "Use the same suite, round, label and seed",
    );
  const completed = checkpoint?.entries ?? [];
  const paid = completed.reduce((s, e) => s + e.charge, 0);
  const open = pending(completed);
  const jobs = d.jobs.slice(completed.length);
  const ceiling = jobs.reduce((s, j) => s + j.cap, 0);
  const progress = spend("runs", label);
  ensure(
    ceiling > 0 &&
      (!checkpoint ||
        (progress.settled >= paid - open &&
          progress.uncertain >= open &&
          progress.total + ceiling <= d.cap)),
    "Invalid ledger or insufficient capacity to resume within original cap",
  );
  const prior = spend("runs");
  console.log(
    label,
    "·",
    jobs.length,
    "jobs remaining · ceiling",
    money(ceiling),
    "· cumulative",
    money(prior.total),
    "including unresolved",
    money(prior.uncertain),
  );
  ensure(prior.total + ceiling <= cumulativeCap, "Cumulative spend limit");
  if (operation === "plan") return;
  const project = values["gcp-project"],
    pin = values["secret-version"];
  const openai = await secret("OPENAI_API_KEY", project, pin),
    exa = await secret("EXA_API_KEY", project, pin);
  const budget = new Budget("runs", label, ceiling);
  try {
    const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    if (checkpoint && reason) {
      ensure(
        !existsSync(dir + "/complete.json") && digest(spend("runs", label)) === digest(progress),
        "Batch changed during resume",
      );
      const resume: Resume = {
        date: new Date().toISOString(),
        revision,
        next: jobs[0].id,
        reason,
        settledOverhead: progress.settled - (paid - open),
        uncertain: progress.uncertain - open,
      };
      save(dir + "/resume-" + (checkpoint.resumes.length + 1) + ".json", resume);
      console.log("Preserved", completed.length, "jobs. Resuming at", resume.next);
    } else {
      mkdirSync(dir, { mode: 0o700 });
      save(dir + "/manifest.json", {
        design: d,
        date: new Date().toISOString(),
        revision,
        node: process.version,
      });
    }
    const infer = responses(openai, budget);
    for (const job of jobs) {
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
    save(dir + "/complete.json", { charge: paid + budget.total, finish: new Date().toISOString() });
    local(label);
    console.log("Verified all local records, grades, costs and SDK exports.");
  } finally {
    budget.close();
    console.log(label, "· session", money(budget.total), "· cumulative", money(spend("runs").total));
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
