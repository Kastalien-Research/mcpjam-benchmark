import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { responses } from "../agent.ts";
import { counter } from "../counting.ts";
import { Budget, cumulativeCap, money, spend } from "../budget.ts";
import { digest, ensure, save, read } from "../core.ts";
import { restoreOpening, type InterruptedOpening } from "./restore.ts";
import { secret } from "../credentials.ts";
import type { Meter } from "../live/gateway.ts";
import { localBatch, prefix, pending, interruptions, type Resume, type Experiment } from "./batch.ts";
import type { Job } from "./plan.ts";
import { summarizeRaw } from "./record.ts";
import { runWorkflow } from "./trial.ts";

type Access = {
  keys: string[];
  connect: (job: Job, budget: Budget) => Meter;
};
type Driver = Experiment & {
  seed: string;
  prepare: (jobs: Job[], project?: string, pin?: string) => Promise<Access>;
};
export async function execute(experiment: Driver) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      label: { type: "string" },
      interruption: { type: "string" },
      seed: { type: "string", default: experiment.seed },
      round: { type: "string", default: "1" },
      "gcp-project": { type: "string" },
      "secret-version": { type: "string", default: "1" },
    },
  });

  const [operation, suite] = positionals;
  ensure(
    positionals.length === 2 && ["run", "plan", "resume"].includes(operation),
    "Use plan|run|resume SUITE [--label NAME] [--round 1|2|3]",
  );
  const label = values.label ?? "workflow-" + suite + "-" + Date.now();
  const d = experiment.design(label, suite, Number(values.round), values.seed);
  const dir = "runs/" + label;
  const reason = interruptions.find((r) => r === values.interruption);
  ensure(
    operation === "resume"
      ? values.label && reason && !existsSync(dir + "/complete.json")
      : !values.interruption,
    "Resume requires an incomplete named batch and --interruption " + interruptions.join("|"),
  );
  const checkpoint =
    operation === "resume" ? prefix(label, "runs", reason === "export", experiment) : undefined;
  if (checkpoint)
    ensure(
      digest(checkpoint.manifest.design) === digest(d),
      "Use the same suite, round, label and seed",
    );
  const completed = checkpoint?.entries ?? [];
  const open = pending(completed);
  const jobs = d.jobs.slice(completed.length);
  const recovered =
    checkpoint && reason === "tool-parameters"
      ? restoreOpening(
          read<InterruptedOpening>(dir + "/invalid-" + (checkpoint.resumes.length + 1) + ".json"),
          jobs[0],
        )
      : undefined;
  const paid = completed.reduce((s, e) => s + e.charge, 0) + (recovered?.proof.charge ?? 0);
  const progress = spend("runs", label);
  const work = jobs.reduce((s, j) => s + j.cap, 0);
  const ceiling = jobs.some((j) => j.measured) ? d.cap - progress.total : work;
  ensure(
    work > 0 &&
      ceiling >= work &&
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
  if (operation === "plan") {
    console.log(jobs.map((j) => j.id + " " + money(j.cap)).join("\n"));
    return;
  }
  ensure(checkpoint || (!existsSync(dir) && progress.total === 0), "Choose an unused label");
  const project = values["gcp-project"],
    pin = values["secret-version"];
  const openai = await secret("OPENAI_API_KEY", project, pin);
  const access = await experiment.prepare(jobs, project, pin);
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
        ...(recovered ? { restored: recovered.proof } : {}),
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
      const saved = job === jobs[0] ? recovered : undefined;
      const before = budget.bills.length,
        started = saved?.started ?? new Date().toISOString();
      const gateway = access.connect(job, budget);
      const spec = experiment.spec?.(job);
      const trial = await runWorkflow(
        job,
        label,
        infer,
        gateway,
        spec,
        job.measured ? counter(openai, budget) : undefined,
        job.measured
          ? (session) => {
              const record = {
                job,
                started,
                session,
                bills: [...(saved?.bills ?? []), ...budget.bills.slice(before)],
              };
              const json = JSON.stringify(record);
              ensure(
                !json.includes(openai) && access.keys.every((k) => !json.includes(k)),
                "Credential reflected",
              );
              save(dir + "/invalid-" + ((checkpoint?.resumes.length ?? -1) + 2) + ".json", record);
            }
          : undefined,
        saved?.opening,
      );
      const bills = [...(saved?.bills ?? []), ...budget.bills.slice(before)],
        file = dir + "/" + job.id;
      const raw = { job, trial, started, bills, hash: digest(trial) };
      const text = JSON.stringify(raw);
      ensure(
        !text.includes(openai) && access.keys.every((k) => !text.includes(k)),
        "Credential reflected",
      );
      save(file + ".json", raw);
      const { entry, scored, sdk } = summarizeRaw(raw, label, spec);
      save(file + ".grade.json", scored);
      save(file + ".inspector.json", sdk);
      console.log(
        job.id,
        scored.pass ? "PASS" : "FAIL",
        scored.fields.filter((f) => f.supported).length + "/" + scored.fields.length + " supported",
        entry.usage.input + " in",
        entry.usage.output + " out",
        money(entry.charge),
        scored.issues.slice(0, 4).join(", "),
      );
    }
    save(dir + "/complete.json", { charge: paid + budget.total, finish: new Date().toISOString() });
    localBatch(label, experiment);
    console.log("Verified all local records, grades, costs and SDK exports.");
  } finally {
    budget.close();
    console.log(label, "· session", money(budget.total), "· cumulative", money(spend("runs").total));
  }
}
export function stop(e: Error) {
  console.error(e.message);
  process.exitCode = 1;
}
