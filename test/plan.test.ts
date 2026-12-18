import test from "node:test";
import assert from "node:assert/strict";
import { USD } from "../src/budget.ts";
import { plan } from "../src/plan.ts";
import { compute } from "../src/live/sandbox.ts";

test("public validation plans have unique assignments, repeatable order and bounded spend", () => {
  for (const [suite, count, cap] of [
    ["quick", 8, 1040000000],
    ["pilot", 20, 2264000000],
    ["validation", 30, 3988400000],
  ] as const) {
    const jobs = plan(suite, "fresh");
    assert.equal(jobs.length, count);
    assert.equal(new Set(jobs.map((j) => j.id)).size, count);
    assert.deepEqual(jobs, plan(suite, "fresh"));
    assert.notDeepEqual(jobs, plan(suite, "other"));
    assert.equal(
      jobs.reduce((s, j) => s + j.cap, 0),
      cap,
    );
    assert.ok(cap + 7_000_000 < 5 * USD);
  }
});
test("programming guidance only changes the first sentence in the direct API condition", () => {
  const a = compute(true),
    b = compute(true, true);
  assert.notEqual(a.description, b.description);
  assert.equal(
    a.description.slice(a.description.indexOf(". ")),
    b.description.slice(b.description.indexOf(". ")),
  );
  assert.deepEqual({ ...a, description: b.description }, b);
  assert.deepEqual(compute(false), compute(false, true));
});
