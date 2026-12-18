import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { digest, read } from "../src/core.ts";
import { USD } from "../src/budget.ts";
import { replayArchive, accounting } from "../src/passages/archive.ts";
import { sheet } from "../src/passages/metrics.ts";
import { experiment } from "../src/services/study.ts";
import { observations, pairs, tables, sum } from "../src/services/metrics.ts";
import { checkCounts, targets, type Measurement } from "../src/services/admission.ts";
import { verifyReplies, type Checks } from "../src/services/fidelity.ts";
import { verifyOrder, type Order } from "../src/services/order.ts";
import { continuationPlan, verifyTurn, type Proof } from "../src/services/continuation.ts";
import { providers } from "../src/services/providers.ts";

const dir = "evidence/services";
const { rows, index, batches } = replayArchive(dir, experiment);
const obs = observations(rows, batches);
const main = obs.filter((r) => r.cohort === "main");
const report = (file: string) => readFileSync("reports/services" + file, "utf8");
const counts = read<{ measures: Measurement[]; reserved: number }>(dir + "/counts.json");
const checks = read<{ records: { cost: number; shown: boolean }[] }[]>(dir + "/preflight.json");
const samples = read<Checks>(dir + "/fidelity.json");
const order = read<Order>(dir + "/order.json");
const plan = continuationPlan(dir);
const extension = read<{
  summary: { plan: string; proofs: Proof[]; held: number; settled: number };
  hash: string;
}>("evidence/services-continuation.json");
const proofs = extension.summary.proofs;
const extra = plan.jobs.map((j, i) => verifyTurn(j, proofs[i]));

test("every workload, interruption and excluded pair balances in the four-service record", () => {
  assert.equal(obs.length, 124);
  assert.deepEqual(
    ["main", "pilot", "affected", "check"].map(
      (cohort) => pairs(obs.filter((x) => x.cohort === cohort)).length,
    ),
    [48, 4, 2, 8],
  );
  for (const p of providers) {
    const byTask = Map.groupBy(pairs(main.filter((x) => x.provider === p)), (x) => x.api.task);
    assert.equal(byTask.size, 4);
    for (const g of byTask.values()) assert.deepEqual(g.map((x) => x.api.round).sort(), [1, 2, 3]);
  }
  assert.equal(index.supplementHash, digest({ checks, counts, samples, order }));
  const preflight = checks.flatMap((c) => c.records);
  assert.equal(preflight.filter((r) => r.shown).length, 8);
  const money = accounting(
    batches,
    preflight.reduce((s, r) => s + r.cost, 0),
  );
  assert.equal(money.interrupted, 25672500);
  assert.equal(money.uncertain, 79672500);
  assert.equal(
    money.total + counts.reserved + extension.summary.settled + extension.summary.held,
    4419836450,
  );
  assert.equal(report(".csv"), sheet(obs));
  assert.equal(report("-tables.md"), tables(obs));
  for (const channel of ["api", "mcp"]) {
    const group = main.filter((r) => r.channel === channel);
    const actual = [
      sum(group, "strict"),
      sum(group, "acquired"),
      sum(group, "visible"),
      sum(group, "supported"),
      sum(group, "inputStop"),
    ];
    assert.deepEqual(actual, channel === "api" ? [24, 139, 123, 99, 5] : [17, 140, 128, 96, 12]);
  }
});

test("the same recorded service hits support all reply checks and the URL placement comparison", () => {
  const result = verifyReplies(rows, obs, samples);
  const anchors = result.filter((r) => r.point.startsWith("field/"));
  assert.equal(anchors.length, 220);
  assert.equal(result.length - anchors.length, 528);
  assert.equal(result.filter((r) => r.text === "both").length, 748);
  assert.equal(result.filter((r) => r.display === "both").length, 694);
  assert.equal(report("-fidelity.csv"), sheet(result));
  const bad = structuredClone(samples);
  bad[0].hit = digest("changed");
  assert.throws(() => verifyReplies(rows, obs, bad), /Invalid MCP/);
  const changes = verifyOrder(rows, obs, order);
  assert.equal(changes.length, 72);
  assert.equal(
    changes.reduce((s, r) => s + r.gained, 0),
    13,
  );
  assert.equal(
    changes.reduce((s, r) => s + r.lost, 0),
    0,
  );
  assert.equal(changes.filter((r) => r.gained && r.trial === "perplexity-gap-api").length, 6);
  assert.equal(report("-url-order.csv"), sheet(changes));
  assert.throws(() => verifyOrder(rows, obs, [{ ...order[0], originalHash: "" }]), /Changed display/);
});

test("all 17 stopped requests fit and get at most one continuation without altering primary grades", () => {
  const audit = checkCounts(targets(rows, batches), counts.measures);
  assert.equal(audit.filter((r) => r.outcome === "exact").length, 8);
  assert.equal(audit.filter((r) => r.outcome === "fits").length, 17);
  assert.equal(report("-admission.csv"), sheet(audit));
  assert.equal(extension.hash, digest(extension.summary));
  assert.equal(plan.hash, extension.summary.plan);
  assert.equal(proofs.length, 17);
  assert.equal(extra.filter((t) => t.outcome === "tool request").length, 4);
  assert.equal(extra.filter((t) => t.outcome === "failed answer").length, 7);
  assert.equal(extra.filter((t) => t.channel === "mcp" && t.recovered).length, 5);
  assert.equal(extra.filter((t) => t.channel === "api" && t.recovered).length, 1);
  assert.equal(report("-continuation.csv"), sheet(extra));
  assert.equal(sum(main, "strict"), 41);
  const proof = structuredClone(proofs[0]);
  assert.throws(
    () => verifyTurn(plan.jobs[0], { ...proof, request: digest("different") }),
    /Inconsistent/,
  );
  assert.throws(() => verifyTurn(plan.jobs[0], { ...proof, calls: 1 }), /Inconsistent/);
  assert.throws(
    () =>
      verifyTurn(plan.jobs[0], { ...proof, usage: { ...proof.usage, input: proof.usage.input + 1 } }),
    /Inconsistent/,
  );
  assert.equal(verifyTurn(plan.jobs[0], { ...proof, ms: 180001 }).recovered, 0);
  proof.stage!.end--;
  assert.throws(() => verifyTurn(plan.jobs[0], proof), /deadline/);
});

test("the offline task-mix calculator uses only the 48 pairs and verified incremental costs", () => {
  const json = report("-mix.html").match(
    /<script type="application\/json" id="study-data">([^<]+)<\/script>/,
  )![1];
  const expected = Object.fromEntries(
    providers.map((provider) => [
      provider,
      ["runtime", "repair", "registry", "gap"].map((task) =>
        [false, true].map((include) => {
          const vector = [0, 0, 0, 0];
          for (const r of main.filter((x) => x.task === task && x.provider === provider)) {
            const k = r.channel === "api" ? 0 : 1;
            const turn = include
              ? extra.find((e) => e.label === r.label && e.trial === r.trial)
              : undefined;
            vector[k] += r.strict + (turn?.recovered ?? 0);
            vector[k + 2] += Math.round(r.totalUSD * USD) + Math.round((turn?.chargeUSD ?? 0) * USD);
          }
          return vector;
        }),
      ),
    ]),
  );
  assert.deepEqual(JSON.parse(json), expected);
});
