import assert from "node:assert/strict";
import test from "node:test";
import { digest, record } from "../src/core.ts";
import { inferenceCost } from "../src/budget.ts";
import type { Infer } from "../src/agent.ts";
import { parameterError, type Meter } from "../src/live/gateway.ts";
import { restoreOpening, type InterruptedOpening } from "../src/passages/restore.ts";
import { runWorkflow, auditWorkflow } from "../src/passages/trial.ts";
import { design, study } from "../src/services/study.ts";

test("transport and other protocol faults remain fatal", () => {
  for (const code of [-32000, -32603, 400, "-32602", undefined])
    assert.equal(
      parameterError(Object.assign(new Error("transport"), { name: "McpError", code })),
      undefined,
    );
  assert.equal(
    parameterError({ name: "McpError", code: -32602, message: "not an SDK error" }),
    undefined,
  );
  assert.equal(parameterError(Object.assign(new Error("other"), { code: -32602 })), undefined);
});
test("Firecrawl returns its own category constraint without using a search, and can replay an interrupted dispatch", async () => {
  const label = "parameter-check",
    job = design(label, "measured-control", 1, "mock").jobs.find(
      (j) => j.task === "registry" && j.channel === "mcp",
    )!;
  const spec = study(job);
  let generations = 0,
    requests = 0;
  const meter = (): Meter => ({
    wire: [],
    exchanges: [],
    fatal: "",
    post: async () => {
      requests++;
      throw Error("unexpected backend");
    },
  });
  const count = async () => {
    throw Error("unexpected count");
  };
  const infer: Infer = async (req) => {
    generations++;
    const result = req.input.find((r) => "type" in r && r.type === "function_call_output");
    if (generations > 1) {
      assert.ok(result && "output" in result);
      assert.match(result.output, /developer and gov categories cannot be combined/);
    }
    return {
      model: job.model,
      usage: { input: 3020, output: 44, cached: 0 },
      calls:
        generations === 1
          ? [
              {
                name: "firecrawl_search",
                args: JSON.stringify({
                  query: "release",
                  limit: 5,
                  categories: ["research", "developer"],
                }),
                id: "sample",
              },
            ]
          : [],
      status: "completed",
      text: generations === 1 ? "" : "{}",
      responseHash: digest(generations),
    };
  };
  const live = await runWorkflow(job, label, infer, meter(), spec, count);
  auditWorkflow(job, label, live, spec);
  assert.equal(live.trace.status, "complete");
  assert.equal(generations, 3);
  assert.equal(live.wire.length, 1);
  const reply = live.wire[0].reply;
  assert.ok(record(reply) && reply.protocolError === -32602 && live.frames[0].error);
  const turn = structuredClone(live.trace.turns[0]);
  turn.actions = [];
  const stopped: InterruptedOpening = {
    job,
    started: new Date().toISOString(),
    bills: [{ label: "openai", amount: inferenceCost(job.model, turn.usage), uncertain: false }],
    session: {
      startupMs: 0,
      wire: [],
      exchanges: [],
      spans: [],
      trace: {
        ...live.trace,
        status: "invalid",
        reason: "Model, budget or tool transport error at firecrawl_search code -32602",
        ms: turn.ms + 606,
        turns: [turn],
      },
    },
  };
  const saved = restoreOpening(stopped, job);
  const restored = await runWorkflow(job, label, infer, meter(), spec, count, undefined, saved.opening);
  auditWorkflow(job, label, restored, spec);
  assert.equal(requests, 0);
  assert.equal(generations, 5);
  assert.ok(restored.trace.ms >= 606);
  assert.deepEqual(
    restored.trace.turns.map((t) => t.requestHash),
    live.trace.turns.map((t) => t.requestHash),
  );
  assert.deepEqual(restored.wire, live.wire);
  assert.equal(turn.actions.length, 0);
  for (const change of [
    (x: InterruptedOpening) => (x.session.trace.turns[0].requestHash = digest("changed")),
    (x: InterruptedOpening) => x.bills[0].amount++,
    (x: InterruptedOpening) => x.session.wire.push(live.wire[0]),
    (x: InterruptedOpening) => (x.session.trace.reason = "transport"),
    (x: InterruptedOpening) => x.session.trace.turns.push(turn),
  ]) {
    const x = structuredClone(stopped);
    change(x);
    assert.throws(() => restoreOpening(x, job));
  }
});
