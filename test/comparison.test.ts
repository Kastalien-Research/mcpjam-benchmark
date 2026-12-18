import { test } from "node:test";
import assert from "node:assert/strict";
import { digest, type Args } from "../src/core.ts";
import { freeze } from "../src/recovery/workspace.ts";
import { cases } from "../src/recovery/cases.ts";
import { type Infer, type Reply } from "../src/terra/model.ts";
import {
  recoveryPacket,
  recoveryPlan,
  recoveryScore,
  recoveryStep,
  runRecovery,
} from "../src/comparison/recovery.ts";
import {
  modes,
  omissionPlan,
  probePacket,
  probeScore,
  render,
  runProbe,
  sample,
  type Arm,
} from "../src/comparison/omission.ts";

const answer = (obj: unknown) => ({
  type: "message",
  role: "assistant",
  content: [{ type: "output_text", text: JSON.stringify(obj) }],
});
const call = (name: string, args: Args, n: number) => ({
  type: "function_call",
  call_id: "test_" + n,
  name,
  arguments: JSON.stringify(args),
});
const reply = (...output: Args[]): Reply => ({
  output,
  ms: 1,
  usage: { input: 100, written: 0, cached: 0, output: 50, reasoning: 0 },
});
const discard = () => {};
test("the hidden request never appears in the opening and only delivered fields can pass", async () => {
  for (const mode of modes)
    for (const round of [1, 2]) {
      const rendering = await render(mode, round),
        s = sample(mode, round);
      const claim = (value: string | number) => ({ ref: s.receipt, value });
      for (const arm of ["api", "mcp", "reopen"] as Arm[]) {
        const job = { round, mode, arm };
        let i = 0;
        const oracle: Infer = async (req) => {
          assert.equal(req.text.format.strict, true);
          if (i++ === 0) {
            assert.equal(req.input.length, 1);
            assert.equal(req.tools.length, 0);
            assert.ok(!JSON.stringify(req).includes("investigation"));
            return reply(answer({ canonical: claim(s.url) }));
          }
          if (arm === "reopen" && i === 2)
            return reply(call("open_original", { receipt: s.receipt }, 1));
          return reply(
            answer({
              embedded: claim(s.other),
              search_id: claim(s.id),
              ...(mode === "tavily"
                ? { first_score: claim(s.scores[0]), second_score: claim(s.scores[1]), eligible: round }
                : {}),
            }),
          );
        };
        const events = await runProbe(job, rendering, oracle, discard);
        const packet = probePacket(job, rendering, events);
        const score = probeScore(packet, rendering);
        assert.ok(score.canonical.pass && score.embedded.pass);
        assert.equal(
          score.pass,
          arm !== "mcp" || mode === "advanced" || mode === "firecrawl",
          JSON.stringify({ job, score }),
        );
        if (mode === "tavily") assert.equal(score.triage, arm !== "mcp");
        if (arm === "reopen") {
          packet.turns[1].calls[0].result.output = "{}";
          assert.throws(() => probeScore(packet, rendering), /recovery output/);
        }
        events[0].hash = digest("tampered");
        assert.throws(() => probePacket(job, rendering, events), /history drift/);
      }
    }
  assert.equal(omissionPlan(1).length, 15);
});
test("same script, distinct continuations and no credit for invisible past receipts", async () => {
  for (const transient of [false, true]) {
    const plan = recoveryPlan(transient);
    assert.equal(plan.length, 16);
    for (const cond of plan) {
      const step = recoveryStep(cond);
      const events = freeze(cond).events;
      const receipts = events
        .filter((e) => e.name === "fetch")
        .map((e) => JSON.parse(e.output).receipt as string);
      for (const r of receipts)
        assert.equal(JSON.stringify(step.input).includes(r), cond.history === "B0");
      assert.equal(
        step.tools.some((t) => t.name === "history"),
        cond.variant === "A3",
      );
      const task = cases[cond.family];
      let n = 0;
      const infer: Infer = async (req) => {
        if (!n++) return reply(call("fetch", { id: task.documents[4].id }, 1));
        const output = req.input.at(-1)!.output;
        assert.equal(typeof output, "string");
        const refs = [...receipts, JSON.parse(String(output)).receipt];
        const result = Object.fromEntries(
          Object.entries(task.key).map(([k, c]) => [
            k,
            {
              value: c.answer,
              evidence: c.requires.map((id: string) => {
                const [doc, part] = id.split(".");
                return refs[task.documents.findIndex((d) => d.id === doc)] + "." + part;
              }),
            },
          ]),
        );
        return reply(answer(result));
      };
      const e = await runRecovery(cond, infer, discard);
      const p = recoveryPacket(cond, e);
      const score = recoveryScore(p);
      assert.equal(score.pass, cond.history === "B0");
      assert.equal(score.recovery.newCited, score.recovery.newRequired);
      p.turns[0].calls[0].result.output = "{}";
      assert.throws(() => recoveryScore(p), /acquisition/);
    }
  }
});
