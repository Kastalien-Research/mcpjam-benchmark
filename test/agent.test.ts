import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { audit, type Infer, type Reply } from "../src/agent.ts";
import { current, Budget, spend, USD, inferenceCap } from "../src/budget.ts";
import { read, save } from "../src/core.ts";
import { inspector } from "../src/inspector.ts";
import { plan } from "../src/plan.ts";
import { recoveryTrial, scoreRecovery, type RecoveryTrial } from "../src/recovery/trial.ts";

const temp = () => mkdtempSync(join(tmpdir(), "mcpjam-test-"));
const mock: Reply = {
  model: current,
  usage: { input: 100, output: 50, cached: 0 },
  responseHash: "fixture",
  status: "completed",
  text: "",
  calls: [],
};

test("price reservations survive interrupted execution, prevent concurrent batches and count retries", () => {
  const root = temp();
  assert.throws(() => new Budget(root, "big", 5 * USD + 1));
  assert.equal(inferenceCap(current), 102_000_000);
  const b = new Budget(root, "test", 500);
  assert.throws(() => new Budget(root, "other", 500));
  b.reserve("lost", 300);
  const settle = b.reserve("successful", 190);
  assert.throws(() => b.reserve("overflow", 11));
  settle(17);
  assert.throws(() => settle(0));
  b.close();
  assert.deepEqual(spend(root), { uncertain: 300, settled: 17, total: 317 });
  for (let i = 0; i < 4; i++) {
    const next = new Budget(root, String(i), 5 * USD);
    next.reserve("attempt", 5 * USD);
    next.close();
  }
  assert.throws(() => new Budget(root, "blocked", 5 * USD), /Cumulative/);
});
test("serialized offline grade survives reload. Inspector respects well-formed wrong answers", async () => {
  for (const correct of [true, false]) {
    const job = plan("smoke", "1")[0];
    assert.ok(job.kind === "recovery");
    let index = 0;
    const infer: Infer = async (req) => {
      assert.equal(req.store, false);
      if (index++ === 0)
        return { ...mock, calls: [{ id: "call_test", name: "fetch", args: '{"id":"sh-n5"}' }] };
      const refs = req.input.flatMap((v) =>
        "output" in v ? [JSON.parse(v.output).receipt + ".p1"] : [],
      );
      const answer = {
        revision: { value: 2, evidence: [refs[1], refs[3], refs[5], refs[7]] },
        units: { value: correct ? 65 : 50, evidence: [refs[3]] },
        unit_cents: { value: 4070, evidence: [refs[3]] },
        lead_days: { value: 6, evidence: [refs[8]] },
      };
      return { ...mock, text: JSON.stringify(answer) };
    };
    const result = await recoveryTrial(job.cond, current, infer);
    const file = join(temp(), "trace.json");
    save(file, result);
    const replay = read<RecoveryTrial>(file);
    const grade = scoreRecovery(replay);
    assert.deepEqual(grade, scoreRecovery(result));
    assert.equal(grade.pass, correct);
    const exported = inspector("smoke", replay.trace, grade);
    assert.equal(exported.passed, correct);
    assert.equal(exported.tokens?.total, 300);
    assert.equal(JSON.parse(JSON.stringify(exported.trace)).messages.length, audit(replay.trace).length);
    replay.trace.turns[0].actions[0].output = "forged";
    assert.throws(() => scoreRecovery(replay), /Request mismatch/);
  }
});
test("infrastructure failure is excluded. Exhaustion is a loss", async () => {
  const job = plan("smoke", "1")[0];
  assert.ok(job.kind === "recovery");
  const c = job.cond;
  const failure = await recoveryTrial(c, current, async () => {
    throw new Error("private");
  });
  assert.equal(failure.trace.status, "invalid");
  assert.ok(!JSON.stringify(failure).includes("private"));
  assert.throws(() => scoreRecovery(failure));
  const partial = await recoveryTrial(c, current, async () => ({ ...mock, status: "incomplete" }));
  assert.equal(partial.trace.status, "exhausted");
  assert.ok(!scoreRecovery(partial).pass);
});
