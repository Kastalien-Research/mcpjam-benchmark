import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Infer } from "../src/agent.ts";
import { Budget, inferenceCost, spend } from "../src/budget.ts";
import { digest, save } from "../src/core.ts";
import { Gateway } from "../src/live/gateway.ts";
import { archivePages } from "../src/passages/sources.ts";
import { design, prefix, pending } from "../src/passages/batch.ts";
import { summarizeRaw, verifyEntry } from "../src/passages/record.ts";
import { runWorkflow } from "../src/passages/trial.ts";

test("keep a rejected action, then recreate only missing exports from its unmodified trace", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "passage-resume-"));
  const label = "interrupted";
  const d = Array.from({ length: 16 }, (_, i) => design(label, "clear", 1, "check-" + i)).find(
    (d) => d.jobs[0].channel === "api",
  )!;
  const job = d.jobs[0];
  const budget = new Budget(root, label, d.cap);
  t.after(() => {
    budget.close();
    rmSync(root, { recursive: true, force: true });
  });
  const g = new Gateway(
    async () => ({ status: 400, response: { error: "Exa HTTP 400" } }),
    budget,
    archivePages,
  );
  let attempts = 0;
  const infer: Infer = async () => {
    const usage = { input: 100, output: 20, cached: 0 };
    const amount = inferenceCost(job.model, usage);
    budget.reserve("openai", amount)(amount);
    const args = JSON.stringify({ code: 'return post("/search",{query:"example"})' });
    const first = attempts++ === 0;
    return {
      status: "completed",
      model: job.model,
      usage,
      responseHash: digest(attempts),
      calls: first ? [{ id: "q", name: "execute_js", args }] : [],
      text: first ? "" : "{}",
    };
  };
  const trial = await runWorkflow(job, label, infer, g);
  const raw = {
    job,
    trial,
    started: new Date().toISOString(),
    bills: budget.bills,
    hash: digest(trial),
  };
  const { entry, scored } = summarizeRaw(raw, label);
  assert.equal(attempts, 3);
  assert.equal(scored.pass, false);
  assert.equal(entry.charge, spend(root, label).total);
  assert.equal(pending([entry]), 7_000_000);
  assert.equal(spend(root, label).uncertain, 7_000_000);
  assert.equal(spend(root, "another").total, 0);
  const altered = structuredClone(entry);
  altered.pages[0].status = 503;
  assert.throws(() => verifyEntry(altered, job, label), /reservation/);
  const falseSettlement = structuredClone(raw);
  falseSettlement.bills.find((b) => b.uncertain)!.uncertain = false;
  assert.throws(() => summarizeRaw(falseSettlement, label), /Unreconciled/);
  const path = join(root, label);
  mkdirSync(path);
  save(join(path, "manifest.json"), {
    design: d,
    date: raw.started,
    revision: "test",
    node: process.version,
  });
  const file = join(path, job.id + ".json");
  save(file, raw);
  const original = readFileSync(file);
  assert.throws(() => prefix(label, root), /Incomplete/);
  const first = prefix(label, root, true);
  assert.equal(first.entries.length, 1);
  assert.equal(digest(first.entries[0]), digest(entry));
  assert.equal(digest(prefix(label, root)), digest(first));
  assert.deepEqual(readFileSync(file), original);
  assert.equal(attempts, 3);
  save(join(path, d.jobs[2].id + ".json"), raw);
  assert.throws(() => prefix(label, root, true), /noncontiguous/);
  save(join(path, "complete.json"), {});
  assert.throws(() => prefix(label, root, true), /completed/);
});

test("separate a transport failure hold from subsequent settled work", () => {
  const root = mkdtempSync(join(tmpdir(), "passage-ledger-"));
  try {
    const first = new Budget(root, "first", 100000);
    first.reserve("openai", 44_000);
    first.close();
    const next = new Budget(root, "next", 100000);
    next.reserve("openai", 80_000)(5_000);
    next.close();
    assert.deepEqual(spend(root), { settled: 5000, uncertain: 44000, total: 49000 });
    assert.deepEqual(spend(root, "first"), { settled: 0, uncertain: 44000, total: 44000 });
    assert.deepEqual(spend(root, "next"), { settled: 5000, uncertain: 0, total: 5000 });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
