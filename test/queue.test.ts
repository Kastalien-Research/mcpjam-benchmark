import { test } from "node:test";
import assert from "node:assert/strict";
import { digest } from "../src/core.ts";
import { lists, loadFields, order, queueScore, receipt, threshold } from "../src/comparison/queue.ts";
import { compareControls, testControls } from "../src/comparison/controls.ts";
test("the queue respects the recorded delivery and distinguishes an empty result from an abstention", () => {
  const { multi, hits, selected, eligible, unique } = lists(loadFields());
  assert.deepEqual([hits, selected, unique, eligible, multi.length], [66, 21, 40, 13, 7]);
  const jobs = order(multi);
  assert.equal(jobs.length, 21);
  for (const job of jobs) {
    const r = multi[job.index];
    const keep = r.hits.flatMap((h, i) => (h.scores![0]! >= threshold ? [i + 1] : []));
    const base = {
      ms: 1,
      usage: { input: 100, cached: 0, written: 0, output: 20, reasoning: 0 },
      hash: digest("req"),
    };
    const answer = JSON.stringify({ receipt: receipt(r), total: r.hits.length, keep });
    const packet = { job, turns: [{ ...base, calls: [], answer }] };
    const result = queueScore(packet, r);
    assert.equal(result.pass, job.arm === "api");
    assert.equal(result.unsupported, job.arm !== "api");
    const unknown = {
      job,
      turns: [
        {
          ...base,
          calls: [],
          answer: JSON.stringify({ receipt: receipt(r), total: r.hits.length, keep: null }),
        },
      ],
    };
    assert.equal(queueScore(unknown, r).pass, false);
    if (job.arm === "reopen") {
      const open = { ...base, calls: [{ valid: true, resultHash: job.responseHash }] };
      const reopened = { job, turns: [open, ...packet.turns] };
      assert.ok(queueScore(reopened, r).pass);
      open.calls[0].resultHash = digest("different");
      assert.throws(() => queueScore(reopened, r), /Unverified/);
    }
  }
});
test("domain and calendar controls reach the fixture independently", async () => {
  const actual = compareControls(await testControls());
  assert.deepEqual(
    actual.map((g) => [g.mode, g.domain, g.dates]),
    [
      ["exa", false, false],
      ["advanced", true, true],
      ["firecrawl", true, true],
      ["tavily", true, true],
      ["perplexity", true, false],
    ],
  );
});
