import test from "node:test";
import assert from "node:assert/strict";
import { digest } from "../src/core.ts";
import type { Packet } from "../src/passages/grade.ts";
import { opening, rewrapped, witnessForOpening } from "../src/passages/opening.ts";
import { plan } from "../src/passages/plan.ts";
import { urls } from "../src/passages/sources.ts";
import { render } from "../src/passages/index.ts";
import { scopeFor } from "../src/passages/trial.ts";

function session(value: unknown): Packet {
  return {
    status: "complete",
    reason: "",
    stages: [
      { answer: JSON.stringify(value), end: 1, claims: { shipped: {} } },
      { answer: "{}", end: 1, claims: { fixed_in: {}, fixed_on: {} } },
    ],
  };
}
test("opening sensitivity chooses by shape alone, with no changes to requests, keys or values elsewhere", () => {
  const claim = { value: "wrong", ref: "p111111" };
  const p = session(claim);
  assert.deepEqual(opening(p), { name: "shipped", candidate: claim });
  assert.deepEqual(opening(session({ other: claim })), opening(p));
  assert.equal(opening(session({ shipped: claim })), undefined);
  assert.equal(opening(session({ ...claim, quote: "no" })), undefined);
  assert.equal(opening(session({ other: claim, another: claim })), undefined);
  assert.equal(opening(session({ value: "only" })), undefined);
  p.stages[0].claims.extra = {};
  assert.equal(opening(p), undefined);
});
test("opening repair requires the original receipt and can never use a later ID", () => {
  const job = plan("clear", 1, "x").find((j) => j.task === "repair" && j.mode === "point")!;
  const scope = scopeFor("test", job);
  const url = urls.py4,
    quote = "Release date: June 3, 2025";
  const h = { exchange: 0, hit: 0, url, hash: digest(quote), sections: [quote] };
  const v = { ...render(url + "\n" + quote, [h], 0, scope, new Set()), hits: [h], error: false };
  const p = session({ value: "2025-06-03", ref: v.rows[0].id });
  const hash = digest(p);
  const w = witnessForOpening(p, [v]);
  const check = rewrapped(job, "test", p, w)!;
  assert.ok(check.fields[0].supported && !check.pass);
  assert.equal(digest(p), hash);
  p.stages[0].end = 0;
  assert.throws(() => rewrapped(job, "test", p, w), /Unverified reference/);
  assert.equal(rewrapped(job, "test", p, witnessForOpening(p, [v]))?.fields[0].defect, "unresolved ID");
});
