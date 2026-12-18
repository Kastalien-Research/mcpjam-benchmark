import { parseArgs } from "node:util";
import { join } from "node:path";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { Budget, cumulativeCap, firstCap, money, spend, USD } from "../budget.ts";
import { digest, ensure, read, save } from "../core.ts";
import { availableModels, secret } from "../credentials.ts";
import { isLabel } from "../local.ts";
import { freshNames, type FreshTask } from "../passages/fresh.ts";
import { upstream } from "../services/meter.ts";
import { config, providers, type Provider } from "../services/providers.ts";
import { fixture, free } from "./controls.ts";
import { inspect } from "./inspector.ts";
import { responses, reservation } from "./model.ts";
import { model, native, protocol, type Channel } from "./protocol.ts";
import { audit, run, type Job, type Report, type Trace } from "./session.ts";
import { workspace } from "./workspace.ts";

export function schedule(
  label: string,
  mode: "live" | "frozen",
  ps: Provider[],
  tasks: FreshTask[],
  round: number,
) {
  ensure(isLabel(label) && Number.isSafeInteger(round) && round > 0, "Invalid label or round");
  ensure(
    ps.length > 0 && new Set(ps).size === ps.length && ps.every((p) => providers.includes(p)),
    "Invalid providers",
  );
  ensure(
    tasks.length > 0 &&
      new Set(tasks).size === tasks.length &&
      tasks.every((t) => freshNames.includes(t)),
    "Invalid tasks",
  );
  ensure(
    mode === "live" || (mode === "frozen" && tasks.length === 1 && tasks[0] === "sqlite49"),
    "Frozen controls use sqlite49",
  );
  const jobs: Job[] = [];
  for (const task of tasks)
    for (const provider of ps) {
      const order: Channel[] = ["api", "mcp"];
      if ((round - 1 + providers.indexOf(provider) + freshNames.indexOf(task)) % 2) order.reverse();
      for (const channel of order)
        jobs.push({
          session: [label, provider, task, channel].join("-"),
          mode,
          provider,
          task,
          channel,
        });
    }
  return { label, protocol, model, native, mode, ps, tasks, round, jobs };
}

type Design = ReturnType<typeof schedule>;
type Manifest = { design: Design; start: string; node: string; lock: string; ceiling: number };
type Capture = { trace: Trace; report: Report; sdkHash: string };
const total = (r: Report) => r.inferenceNanoUSD + r.serviceNanoUSD;

export function replay(root: string, label: string) {
  ensure(isLabel(label), "Invalid label");
  const dir = join(root, label);
  const manifest = read<Manifest>(join(dir, "manifest.json"));
  const { design: d } = manifest;
  ensure(
    d.label === label && digest(d) === digest(schedule(label, d.mode, d.ps, d.tasks, d.round)),
    "Wrong schedule",
  );
  const reports = d.jobs.map((job) => {
    const { trace, report, sdkHash } = read<Capture>(join(dir, job.session + ".json"));
    const inspector = read<unknown>(join(dir, job.session + ".inspector.json"));
    ensure(
      digest(job) === digest(trace.job) &&
        digest(audit(trace)) === digest(report) &&
        digest(inspector) === sdkHash,
      "Capture mismatch",
    );
    return report;
  });
  const complete = read<{ charge: number; hash: string }>(join(dir, "complete.json"));
  ensure(
    complete.hash === digest({ manifest, reports }) &&
      reports.reduce((s, r) => s + total(r), 0) === complete.charge &&
      spend(root, label).total === complete.charge &&
      complete.charge <= manifest.ceiling,
    "Billing or completion mismatch",
  );
  return { manifest, reports, complete };
}

export function spendingLimit(d: Design, root: string, completeStudy = false) {
  if (!completeStudy) return cumulativeCap;
  const task = d.tasks[0];
  ensure(
    root === "runs" &&
      d.mode === "live" &&
      d.tasks.length === 1 &&
      ["sqlite43", "node24", "python39", "prices"].includes(task) &&
      d.ps.join(",") === providers.join(",") &&
      [1, 2].includes(d.round) &&
      d.label === "terra-full-" + task + "-r" + d.round,
    "Only the eight remaining Terra batches can use the study extension",
  );
  return 30 * USD;
}

async function execute(d: Design, root: string, limit: number, project?: string, version?: string) {
  const dir = join(root, d.label);
  ensure(!existsSync(dir) && !spend(root, d.label).total, "Use a new batch label");
  const ceiling = Math.min(firstCap, limit - spend(root).total);
  ensure(ceiling >= reservation, "Insufficient funds to reserve a native generation");
  const key = await secret("OPENAI_API_KEY", project, version);
  ensure((await availableModels(key)).includes(model), "Terra unavailable. No model substitution.");
  const credentials = new Map<Provider, string>();
  for (const p of d.ps) {
    const c = config[p];
    ensure(
      read<{ version: string }>("node_modules/" + c.packageName + "/package.json").version === c.version,
      "Unexpected MCP version",
    );
    if (d.mode === "live") credentials.set(p, await secret(c.key, project, version));
  }
  const privateKeys = [key, ...credentials.values()];
  const safe = (data: unknown) => {
    const s = JSON.stringify(data);
    ensure(!privateKeys.some((k) => s.includes(k)), "Credential in output. Stopping.");
    return s;
  };
  const budget = new Budget(root, d.label, ceiling, limit);
  const reports: Report[] = [];
  try {
    mkdirSync(dir, { mode: 0o700 });
    const manifest: Manifest = {
      design: d,
      start: new Date().toISOString(),
      node: process.version,
      lock: digest(readFileSync("package-lock.json", "utf8")),
      ceiling,
    };
    save(join(dir, "manifest.json"), manifest);
    console.log(d.label, d.mode, model, d.jobs.length, "assignments, exposure ceiling", money(ceiling));
    for (const job of d.jobs) {
      const p = job.provider;
      console.log("Starting", job.session);
      const live = d.mode === "live";
      const host = await workspace(
        p,
        job.channel,
        live ? upstream(p, credentials.get(p)!, true) : fixture(p),
        live ? budget : free,
      );
      try {
        const base = join(dir, job.session);
        const { trace, report } = await run(job, host, responses(key, budget), (turns) => {
          appendFileSync(base + ".turns.jsonl", safe(turns.at(-1)) + "\n", { mode: 0o600, flush: true });
        });
        const inspector = inspect(trace);
        const capture = { trace, report, sdkHash: digest(inspector) };
        safe(capture);
        safe(inspector);
        save(base + ".json", capture);
        save(base + ".inspector.json", inspector);
        reports.push(report);
        console.log(
          job.session,
          report.verdict.pass ? "pass" : "miss",
          report.verdict.fields.filter((f) => f.supported).length + "/3 supported",
          report.searches + " searches",
          report.requests + " upstream",
          report.blocked + " blocked",
          money(total(report)),
        );
        ensure(
          !budget.bills.some((b) => b.uncertain),
          "Unsettled request. Review the ledger before continuing.",
        );
      } finally {
        await host.close();
      }
    }
    ensure(reports.reduce((s, r) => s + total(r), 0) === budget.total, "Unexpected charges");
    save(join(dir, "complete.json"), {
      end: new Date().toISOString(),
      hash: digest({ manifest, reports }),
      charge: budget.total,
    });
    replay(root, d.label);
    console.log(
      "Verified",
      reports.length,
      "private traces and SDK exports. Batch",
      money(budget.total),
      "ledger",
      money(spend(root).total),
    );
  } finally {
    budget.close();
  }
}

async function main() {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      label: { type: "string" },
      root: { type: "string", default: "runs" },
      providers: { type: "string", default: "firecrawl" },
      tasks: { type: "string", default: "sqlite49" },
      round: { type: "string", default: "1" },
      project: { type: "string" },
      "secret-version": { type: "string" },
      frozen: { type: "boolean" },
      live: { type: "boolean" },
      "complete-study": { type: "boolean" },
    },
  });
  ensure(positionals.length <= 1, "Use plan, run or replay");
  const op = positionals[0] ?? "plan";
  if (op === "replay") {
    ensure(v.label, "Use --label to replay a local run");
    const result = replay(v.root, v.label);
    console.log(v.label, result.reports.length, "verified", money(result.complete.charge));
    return;
  }
  const d = schedule(
    v.label ?? "terra-" + Date.now(),
    v.frozen ? "frozen" : "live",
    v.providers.split(",") as Provider[],
    v.tasks.split(",") as FreshTask[],
    Number(v.round),
  );
  const limit = spendingLimit(d, v.root, v["complete-study"]);
  if (op === "plan") {
    console.log("Preview only. Run with run --live to incur charges.");
    const exposure = spend(v.root).total;
    const room = Math.max(0, Math.min(firstCap, limit - exposure));
    console.log("Ledger exposure", money(exposure), "available for this batch", money(room));
    console.log(
      "Required headroom before each model request",
      money(reservation),
      "settled to actual token usage.",
    );
    if (room < reservation) console.log("Insufficient headroom. No live execution available.");
    console.log(JSON.stringify(d, null, 2));
    return;
  }
  ensure(op === "run" && v.live && v.label, "Use run --live --label NAME for billable inference");
  await execute(d, v.root, limit, v.project, v["secret-version"]);
}
if (import.meta.main)
  main().catch((e) => {
    // Never print service bodies, credentials or SDK error objects.
    const reason = e instanceof Error ? e.message : "";
    console.error(
      "Stopped. No score for an incomplete pair.",
      /^[\w .,/:;$()'-]{1,135}$/.test(reason) ? reason : "Check private checkpoints and ledger.",
    );
    process.exitCode = 1;
  });
