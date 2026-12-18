import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { Budget, firstCap, money, spend } from "../budget.ts";
import { digest, ensure, read, record, save } from "../core.ts";
import { secret } from "../credentials.ts";
import { isLabel } from "../local.ts";
import { localBatch, verifyBatch } from "../passages/batch.ts";
import type { Raw } from "../passages/record.ts";
import { experiment } from "./study.ts";
import { checkCounts, reconstruct, targets, type Measurement } from "./admission.ts";

const { positionals: labels, values: v } = parseArgs({
  allowPositionals: true,
  options: {
    label: { type: "string", default: "input-counts" },
    live: { type: "boolean" },
    "gcp-project": { type: "string" },
    "secret-version": { type: "string", default: "1" },
  },
});
async function main() {
  ensure(
    isLabel(v.label) &&
      labels.length > 0 &&
      labels.every(isLabel) &&
      new Set(labels).size === labels.length,
    "Choose distinct local batch labels",
  );
  const batches = labels.map((l) => localBatch(l, experiment));
  const selection = targets(
    batches.flatMap((b) => verifyBatch(b, experiment)),
    batches,
  );
  const plan = selection.map((r) => {
    const raw = read<Raw>(join("runs", r.label, r.job.id + ".json"));
    ensure(digest(raw.trial) === r.entry.rawHash, "Changed private recording");
    return reconstruct(r, raw.trial.trace);
  });
  const dir = join("runs", v.label);
  const hash = digest(plan.map((p) => p.proof));
  const file = (i: number) => join(dir, i + ".json");
  const prior: Measurement[] = [];
  if (existsSync(dir)) {
    ensure(read<{ hash: string }>(join(dir, "plan.json")).hash === hash, "Changed count targets");
    for (const [i, p] of plan.entries()) {
      if (!existsSync(file(i))) break;
      const m = read<Measurement>(file(i));
      ensure(digest(m) === digest({ ...p.proof, count: m.count }), "Changed count proof");
      prior.push(m);
    }
  }
  const remaining = plan.slice(prior.length);
  const cap = remaining.reduce((s, p) => s + p.proof.allowance, 0);
  const history = spend("runs", v.label);
  ensure(
    history.total + cap <= firstCap && history.uncertain >= prior.reduce((s, p) => s + p.allowance, 0),
    "Insufficient count allowance",
  );
  console.log(
    remaining.length,
    "counts remaining, reserve",
    money(cap),
    "plus prior",
    money(history.total),
  );
  if (!v.live) return;
  if (remaining.length) {
    const key = await secret("OPENAI_API_KEY", v["gcp-project"], v["secret-version"]);
    const budget = new Budget("runs", v.label, cap);
    try {
      ensure(digest(spend("runs", v.label)) === digest(history), "Count progress changed");
      if (!existsSync(dir)) {
        mkdirSync(dir, { mode: 0o700 });
        save(join(dir, "plan.json"), { hash, labels });
      }
      for (const { body, proof } of remaining) {
        // No tariff in the count response. Keep the full input reservation.
        budget.reserve("openai-input-count-allowance", proof.allowance);
        const res = await fetch("https://api.openai.com/v1/responses/input_tokens", {
          method: "POST",
          body: JSON.stringify(body),
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
          redirect: "error",
          signal: AbortSignal.timeout(30000),
        });
        ensure(res.ok, "Count HTTP " + res.status);
        const data: unknown = await res.json();
        ensure(
          record(data) &&
            data.object === "response.input_tokens" &&
            typeof data.input_tokens === "number" &&
            Number.isSafeInteger(data.input_tokens) &&
            data.input_tokens > 0 &&
            data.input_tokens <= proof.forecastInput,
          "Invalid count response",
        );
        const m = { ...proof, count: data.input_tokens };
        save(file(prior.length), m);
        prior.push(m);
        console.log(prior.length, proof.kind, m.count);
      }
    } finally {
      budget.close();
    }
  }
  const outcomes = checkCounts(selection, prior);
  const summary = { measures: prior, reserved: spend("runs", v.label).uncertain };
  const dest = join(dir, "summary.json");
  if (!existsSync(dest)) save(dest, summary);
  ensure(digest(read(dest)) === digest(summary), "Summary changed");
  for (const [name, g] of Map.groupBy(outcomes, (r) => r.outcome)) console.log(name, g.length);
  console.log("Count allowance", money(summary.reserved), "cumulative", money(spend("runs").total));
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
