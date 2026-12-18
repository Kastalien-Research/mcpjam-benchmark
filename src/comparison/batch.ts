import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { digest, ensure, read, save } from "../core.ts";
import { availableModels, secret } from "../credentials.ts";
import { isLabel } from "../local.ts";
import { Budget, cumulativeCap, firstCap, money, spend } from "../budget.ts";
import { model, native } from "../terra/protocol.ts";
import { reservation, responses, type Infer } from "../terra/model.ts";
import { config, providers } from "../services/providers.ts";
import type { Event } from "./engine.ts";

export const provenance = () => ({
  model,
  native,
  lock: digest(readFileSync("package-lock.json", "utf8")),
  versions: Object.fromEntries(providers.map((p) => [p, config[p].version])),
});
export const room = (root: string) => Math.min(firstCap, cumulativeCap - spend(root).total);
export async function paid<T>(
  label: string,
  plan: T[],
  project: string | undefined,
  execute: (
    job: T,
    index: number,
    infer: Infer,
    budget: Budget,
    log: (event: Event) => void,
  ) => Promise<{ data: unknown; charged: number }>,
  extraSecrets: string[] = [],
) {
  const root = "runs",
    dir = join(root, label);
  ensure(
    isLabel(label) && !existsSync(dir) && !spend(root, label).total && plan.length > 0,
    "New nonempty batch required",
  );
  const ceiling = room(root);
  ensure(ceiling >= reservation, "Insufficient native generation reserve");
  for (const p of providers) {
    const c = config[p];
    ensure(
      read<{ version: string }>("node_modules/" + c.packageName + "/package.json").version === c.version,
      "Wrong package",
    );
  }
  const apiKey = await secret("OPENAI_API_KEY", project);
  ensure((await availableModels(apiKey)).includes(model), "Terra unavailable");
  const secrets = [apiKey, ...extraSecrets];
  const safe = (data: unknown) => {
    const s = JSON.stringify(data);
    ensure(!secrets.some((k) => s.includes(k)), "Credential in output");
    return s;
  };
  const budget = new Budget(root, label, ceiling);
  try {
    mkdirSync(dir, { mode: 0o700 });
    const manifest = {
      label,
      plan,
      start: new Date().toISOString(),
      ceiling,
      node: process.version,
      ...provenance(),
    };
    save(join(dir, "manifest.json"), manifest);
    const infer = responses(apiKey, budget);
    const hashes: string[] = [];
    for (const [i, job] of plan.entries()) {
      ensure(ceiling - budget.total >= reservation, "Funding stop before next job");
      const base = join(dir, String(i));
      const log = (event: Event) =>
        appendFileSync(base + ".turns.jsonl", safe(event) + "\n", { mode: 0o600, flush: true });
      console.log("Begin", i, JSON.stringify(job));
      const start = budget.total;
      const { data, charged } = await execute(job, i, infer, budget, log);
      safe(data);
      save(base + ".json", data);
      hashes.push(digest(data));
      ensure(
        !budget.bills.some((b) => b.uncertain) && charged === budget.total - start,
        "Unresolved charge or meter mismatch",
      );
      console.log("Verified", i, money(charged), "batch", money(budget.total));
    }
    ensure(spend(root, label).total === budget.total, "Ledger mismatch");
    save(join(dir, "complete.json"), {
      end: new Date().toISOString(),
      charge: budget.total,
      hash: digest({ manifest, hashes }),
    });
    console.log("Completed", label, "ledger", money(spend(root).total));
  } finally {
    budget.close();
  }
}

export function captures<T>(label: string, plan: unknown[]) {
  ensure(isLabel(label), "Bad batch name");
  const dir = join("runs", label);
  const manifest = read<{ plan: unknown[]; label: string; start: string; ceiling: number }>(
    join(dir, "manifest.json"),
  );
  const done = read<{ charge: number; hash: string; end: string }>(join(dir, "complete.json"));
  ensure(
    manifest.label === label &&
      digest(manifest.plan) === digest(plan) &&
      manifest.ceiling <= firstCap &&
      done.charge <= manifest.ceiling,
    "Plan or budget mismatch",
  );
  const rows = plan.map((_, i) => read<T>(join(dir, i + ".json")));
  ensure(
    done.hash === digest({ manifest, hashes: rows.map(digest) }) &&
      done.charge === spend("runs", label).total,
    "Changed capture or charge",
  );
  for (const [k, v] of Object.entries(provenance()))
    ensure(
      digest(v) === digest((manifest as Record<string, unknown>)[k]),
      "Different execution environment",
    );
  return { label, rows, start: manifest.start, end: done.end, charge: done.charge };
}

export function stop(e: unknown) {
  const message = e instanceof Error ? e.message : "";
  console.error(
    "Stopped. Keep incomplete records separate.",
    /^[\w .,:;$()'-]{1,120}$/.test(message) ? message : "Check private checkpoints and ledger",
  );
  process.exitCode = 1;
}
