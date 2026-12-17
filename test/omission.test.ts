import assert from "node:assert/strict";
import test from "node:test";
import type { Infer, Reply } from "../src/agent.ts";
import { current } from "../src/budget.ts";
import { digest } from "../src/core.ts";
import { evaluate } from "../src/evaluate.ts";
import { python } from "../src/live/tasks.ts";
import { fixture, origin, query, type Capture } from "../src/omission/capture.ts";
import { projectOmission, scoreOmission } from "../src/omission/grade.ts";
import { omissionTrial, type Representation } from "../src/omission/trial.ts";
const release = "Release date: June 3, 2025";
const superseded = "Python 3.12.11 has been superseded by Python 3.12.16.";
const sentence =
  "Python 3.12.10 was the last full bugfix release of Python 3.12 with binary installers.";
const short = release + "\n" + superseded;
const full = short + "\n" + sentence;
const mock: Reply = {
  status: "completed",
  calls: [],
  usage: { input: 30, cached: 0, output: 20 },
  responseHash: "test",
  text: "",
  model: current,
};
function capture(context = short, text = full): Capture {
  const response = { context, results: [{ url: python, text }] };
  return {
    date: "test",
    origin,
    hash: digest(response),
    exchange: {
      path: "/search",
      body: query,
      status: 200,
      ms: 1,
      response,
      cost: 7000000,
      basis: "reported",
    },
  };
}
test("reject the fallback formatter, leaked detail, drifted control and missing original", () => {
  assert.throws(() => fixture(capture("")), /No combined/);
  assert.throws(() => fixture(capture(full)), /leaks/);
  assert.throws(() => fixture(capture(release)), /control/);
  assert.throws(() => fixture(capture(short, short)), /missing/);
  const c = capture();
  c.exchange.body = { ...query, numResults: 2 };
  assert.throws(() => fixture(c), /provenance/);
});
test("fork one missed opening, count both follow-ups and only credit delivered evidence", async () => {
  const f = fixture(capture());
  const run = async (representation: Representation) => {
    const infer: Infer = async (req) => {
      const content = req.input
        .flatMap((t) => ("role" in t && t.role === "user" ? [t.content] : []))
        .at(-1)!;
      const answer = (value: string | null, quote: string | null) => ({
        ...mock,
        text: JSON.stringify({ value, quote }),
      });
      if (content.includes("maintainer")) return answer("3.12.16", superseded);
      if (content.includes("builder")) {
        if (req.tools.length && !req.input.some((t) => "name" in t && t.name === "open_original"))
          return { ...mock, calls: [{ name: "open_original", args: "{}", id: "read" }] };
        return answer("3.12.10", sentence);
      }
      return answer(null, null);
    };
    return omissionTrial({ representation, order: ["detail", "control"] }, current, infer, f);
  };
  for (const arm of ["historical", "full", "recoverable"] as const) {
    const t = await run(arm);
    const packet = projectOmission(t, f);
    const g = scoreOmission(packet);
    assert.equal(g.pass, false);
    assert.equal(g.phases.opening.pass, false);
    assert.ok(g.phases.control.pass);
    assert.ok(g.phases.detail.semantic);
    assert.equal(g.phases.detail.pass, arm !== "historical");
    assert.equal(g.phases.detail.reads, arm === "recoverable" ? 1 : 0);
    assert.equal(g.phases.control.reads, 0);
    assert.deepEqual(evaluate("test", t, f).grade, g);
    t.branches.control.input[1] = { role: "user", content: full };
    assert.throws(() => projectOmission(t, f), /fork/);
  }
});
import { probe } from "../src/omission/probe.ts";
test("published advanced tool preserves a page passage beyond a short combined context", async () => {
  const result = await probe(capture());
  assert.deepEqual(result.hasInstallerSentence, {
    full: true,
    historical: false,
    current: true,
    display: true,
  });
});
