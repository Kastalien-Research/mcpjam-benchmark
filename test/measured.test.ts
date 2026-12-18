import assert from "node:assert/strict";
import test from "node:test";
import { runAgent, audit, type Infer, type Setup } from "../src/agent.ts";
import { current, limits, firstCap } from "../src/budget.ts";
import { digest } from "../src/core.ts";
import { copyWitness, bindStage } from "../src/passages/grade.ts";
import { render } from "../src/passages/index.ts";
import { derive } from "../src/passages/derive.ts";
import { fresh, freshNames } from "../src/passages/fresh.ts";
import { jobCase, names } from "../src/passages/tasks.ts";
import { design, study } from "../src/services/study.ts";
import { providers } from "../src/services/providers.ts";
import { type Counter } from "../src/counting.ts";

const setup: Setup = {
  model: current,
  instructions: "p".repeat(65_000),
  input: [{ role: "user", content: "first" }],
  followup: "second",
  maxBytes: 12288,
  tools: [],
};
const tools = {
  list: [],
  invoke: async () => {
    throw new Error("unexpected tool");
  },
  close: async () => {},
};
const infer: Infer = async (req, cap) => {
  assert.equal(cap.input, 32_000);
  return {
    status: "completed",
    model: req.model,
    usage: { input: 32_000, cached: 2000, output: 10 },
    calls: [],
    text: "{}",
    responseHash: digest(req),
  };
};
const count: Counter = async (body, bytes, ms) => {
  assert.ok(bytes > limits.input && ms > 0);
  assert.equal(body.instructions, setup.instructions);
  assert.equal(body.model, setup.model);
  return 32_000;
};

test("measure only threatened requests, including consecutive turns right up to the original cap", async () => {
  const old = await runAgent(setup, tools, infer);
  assert.equal(old.reason, "input admission");
  assert.equal(old.turns.length, 0);
  const trace = await runAgent(setup, tools, infer, count);
  assert.equal(trace.status, "complete");
  assert.deepEqual(
    trace.admissions!.map((m) => m.used),
    [0, 32000],
  );
  audit(trace);
  const tampered = structuredClone(trace);
  tampered.admissions!.pop();
  assert.throws(() => audit(tampered), /admission measurement/);
  const body = structuredClone(trace);
  body.admissions![0].body = digest("different tools");
  assert.throws(() => audit(body), /different input/);
  const mismatched = structuredClone(trace);
  mismatched.turns[0].usage.input--;
  assert.throws(() => audit(mismatched), /usage differ/);
  const normal = await runAgent(
    { ...setup, instructions: "short" },
    tools,
    async (req, cap, ms) => ({
      ...(await infer(req, { ...cap, input: 32000 }, ms)),
      usage: { input: 120, cached: 0, output: 2 },
    }),
    async () => {
      throw new Error("unnecessary measurement");
    },
  );
  audit(normal);
  assert.equal(normal.status, "complete");
  assert.deepEqual(normal.admissions, []);
});

test("a real one-token overrun stops before inference, and missing or inconsistent counts invalidate the trial", async () => {
  let n = 0;
  const trace = await runAgent(setup, tools, infer, async () => (++n === 1 ? 32_000 : 32_001));
  assert.equal(trace.turns.length, 1);
  assert.equal(trace.reason, "input admission");
  audit(trace);
  const forged = structuredClone(trace);
  forged.admissions!.at(-1)!.count--;
  assert.throws(() => audit(forged), /Incorrect admission/);
  const failed = await runAgent(setup, tools, infer, async () => {
    throw new Error("private failure");
  });
  assert.equal(failed.status, "invalid");
  assert.ok(!JSON.stringify(failed).includes("private failure"));
  for (const bad of [-1, 0, 100_000, 12.5, NaN])
    assert.equal((await runAgent(setup, tools, infer, async () => bad)).status, "invalid");
  const mismatch = await runAgent(
    setup,
    tools,
    async (req, cap, ms) => ({
      ...(await infer(req, cap, ms)),
      usage: { input: 32001, cached: 0, output: 2 },
    }),
    count,
  );
  assert.equal(mismatch.status, "invalid");
  assert.equal(mismatch.reason, "Input count mismatch");
});

test("literal Markdown excerpts must survive in the right source, reply and timely successful display", () => {
  const job = design("m", "measured-control", 1, "seed").jobs.find(
    (j) => j.task === "runtime" && j.channel === "mcp",
  )!;
  const url = jobCase(job.task).opening.facts.october_status.url;
  const q = "## [2024-10-16, Version 22.10.0 (Current), @aduh95]";
  const source = q + "(#release)",
    reply = JSON.stringify({ url, markdown: source });
  const hit = { exchange: 0, hit: 0, url, hash: digest(source), sections: [source], reply };
  const view = { ...render(reply, [], 0, "", new Set(), false), error: false, hits: [hit] };
  assert.equal(copyWitness([view], url, q)?.display, undefined);
  assert.equal(copyWitness([view], url, q, job)?.literal, true);
  assert.equal(copyWitness([view], url, source, job)?.display, 0);
  for (const other of [
    { ...view, error: true },
    { ...view, clean: q },
    { ...view, clean: url },
    { ...view, hits: [{ ...hit, reply: url }] },
    { ...view, hits: [{ ...hit, sections: ["other"] }] },
    { ...view, hits: [{ ...hit, url: url + "-wrong" }] },
  ])
    assert.equal(copyWitness([other], url, q, job)?.display, undefined);
  assert.equal(copyWitness([view], url, q.replace("Current", "LTS"), job)?.display, undefined);
  const answer = JSON.stringify({ october_status: { value: "Current", url, quote: q } });
  assert.equal(bindStage(job, [view], 0, answer, 0).claims.october_status.copied, undefined);
  assert.equal(bindStage(job, [view], 0, answer, 1).claims.october_status.copied?.literal, true);

  // A JSON array's opening bracket can also be mistaken for part of a link.
  const array = JSON.stringify([{ url, raw_content: source }]);
  const api = { ...view, clean: array, hits: [{ ...hit, reply: undefined }] };
  assert.equal(copyWitness([api], url, source)?.display, undefined);
  assert.equal(copyWitness([api], url, source, job)?.literal, true);
});

test("balanced fresh schedules use distinct sources, reconstruct decisions and keep the same agent limits", () => {
  const urls = (n: Parameters<typeof jobCase>[0]) =>
    [jobCase(n).opening, jobCase(n).followup].flatMap((b) => Object.values(b.facts).map((f) => f.url));
  const prior = new Set(names.flatMap(urls));
  const seen = new Set<string>();
  assert.equal(freshNames.length, 8);
  for (const name of freshNames) {
    for (const url of new Set(urls(name))) {
      assert.ok(!seen.has(url) && !prior.has(url));
      seen.add(url);
    }
    const c = fresh[name],
      facts = { ...c.opening.facts, ...c.followup.facts };
    const values = Object.fromEntries(Object.entries(facts).map(([k, f]) => [k, f.value]));
    assert.equal(derive(name, values), c.decision);
    const rounds = [1, 2].map((r) => design("t", "fresh-" + name, r, "measured-1"));
    assert.throws(() => design("t", "fresh-" + name, 3, "measured-1"));
    for (const round of rounds) {
      assert.ok(round.cap <= firstCap);
      assert.equal(round.jobs.length, 8);
      assert.deepEqual(round.limits, limits);
      assert.equal(new Set(round.jobs.map((j) => digest(study(j).questions))).size, 1);
      assert.ok(round.jobs.every((j) => j.measured && j.literalCopies && j.markdownEmphasis));
      assert.ok(
        round.jobs.every(
          (j) => study(j).questions[0].includes("native domain allowlist") === name.startsWith("node"),
        ),
      );
    }
    for (const provider of providers) {
      const [a, b] = rounds.map((r) => r.jobs.filter((j) => j.provider === provider));
      assert.deepEqual(a, b.toReversed());
      assert.equal(
        a[0].cap,
        design("t", "audits", 1, "seed").jobs.find((j) => j.provider === provider)!.cap,
      );
    }
  }
  assert.equal(seen.size, 18);
});
