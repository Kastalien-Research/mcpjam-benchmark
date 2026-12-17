import assert from "node:assert/strict";
import test from "node:test";
import type { Reply } from "../src/agent.ts";
import { current } from "../src/budget.ts";
import { digest } from "../src/core.ts";
import { python, installers } from "../src/live/tasks.ts";
import { projectReference, referenceTrial, scoreReference } from "../src/references.ts";

const make = (url: string, quote: string) => ({
  url,
  quote,
  id: "p" + digest([url, quote]).slice(0, 8),
});
const release = make(
  python,
  "Python 3.12.10 was the last full bugfix release of Python 3.12 with binary installers.",
);
const earlier = make(installers, "Release date: April 8, 2025");
const distraction = make(python, "Release date: June 3, 2025");
const mock: Reply = {
  model: current,
  status: "completed",
  usage: { input: 100, output: 10, cached: 0 },
  calls: [],
  text: "",
  responseHash: "example",
};
test("copy and pointer resolve to the same deliverable. Foreign, fabricated or incorrect references fail", async () => {
  const results = [];
  for (const mode of ["reference", "copy"] as const) {
    const claim = (row: typeof release, value: string) =>
      mode === "reference" ? { value, ref: row.id } : { value, url: row.url, quote: row.quote };
    const run = async (row: typeof release) => {
      const trial = await referenceTrial(
        { mode, origin: "api" },
        current,
        async () => ({
          ...mock,
          text: JSON.stringify({
            installer_version: claim(release, "3.12.10"),
            installer_date: claim(row, "2025-04-08"),
          }),
        }),
        { source: "mock", rows: [earlier, distraction, release] },
      );
      return projectReference(trial);
    };
    const packet = await run(earlier);
    const grade = scoreReference(packet);
    assert.ok(grade.answerable && grade.semantic && grade.pass);
    results.push(grade.delivered);
    assert.ok(!scoreReference(await run(distraction)).pass);
    assert.ok(!scoreReference(await run(make(installers, "Bogus passage"))).pass);
    const mismatch = structuredClone(packet);
    mismatch.matched[0].quote = "Edited after evaluation";
    assert.throws(() => scoreReference(mismatch), /Unverified/);
    assert.equal(scoreReference({ ...packet, answer: "{}" }).pass, false);
  }
  assert.deepEqual(results[0], results[1]);
});
