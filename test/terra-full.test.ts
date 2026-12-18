import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Budget, spend, USD } from "../src/budget.ts";
import { freshNames } from "../src/passages/fresh.ts";
import { providers } from "../src/services/providers.ts";
import { schedule, spendingLimit } from "../src/terra/cli.ts";
import { checkMatrix, fullStudy, resources, tasks } from "../src/terra/full.ts";
import { summary } from "../src/terra/results.ts";
import { mix } from "../src/terra/full-report.ts";

test("the study ceiling is opt-in, limited to the missing task, provider, round and label combinations", () => {
  for (const task of ["sqlite43", "node24", "python39", "prices"] as const)
    for (const round of [1, 2]) {
      const label = "terra-full-" + task + "-r" + round;
      const d = schedule(label, "live", [...providers], [task], round);
      assert.equal(spendingLimit(d, "runs"), 25 * USD);
      assert.equal(spendingLimit(d, "runs", true), 30 * USD);
      for (const other of [
        { ...d, label: "another-label" },
        { ...d, round: 3 },
        { ...d, ps: d.ps.slice(1) },
        schedule(label, "frozen", [...providers], ["sqlite49"], round),
        schedule(label, "live", [...providers], [task, "employment"], round),
        schedule("terra-full-employment-r" + round, "live", [...providers], ["employment"], round),
      ])
        assert.throws(() => spendingLimit(other, "runs", true), /remaining Terra/);
      assert.throws(() => spendingLimit(d, "different-root", true), /remaining Terra/);
    }
});

test("workload controls reproduce the original and expanded counts and costs for all servers", () => {
  const { rows } = fullStudy();
  const html = mix(rows);
  const parsed = JSON.parse(html.split('id="study-data">')[1].split("</script>")[0]);
  assert.deepEqual(parsed.families, ["SQLite", "Node.js", "Python", "BLS"]);
  for (const p of providers) {
    const sample = rows.filter((r) => r.provider === p);
    const cells = parsed.data[p];
    assert.deepEqual(
      cells.map((v: { n: number }) => v.n),
      [4, 4, 4, 4],
    );
    for (const rule of ["primary", "reviewed", "charges"] as const) {
      for (const [i, c] of (["api", "mcp"] as const).entries()) {
        const fromCells = cells.reduce((n: number, v: Record<string, number[]>) => n + v[rule][i], 0);
        const fromEvidence = sample.reduce(
          (n, d) => n + (rule === "charges" ? d[c].charge : Number(d[c][rule])),
          0,
        );
        assert.equal(fromCells, fromEvidence);
      }
    }
  }
});

test("the completion budget keeps open holds and the five-dollar batch ceiling", () => {
  const root = mkdtempSync(join(tmpdir(), "terra-ledger-"));
  for (let i = 0; i < 5; i++) {
    const b = new Budget(root, "previous-" + i, 5 * USD);
    const settle = b.reserve("request", 5 * USD);
    if (i < 4) settle(5 * USD);
    b.close();
  }
  assert.throws(() => new Budget(root, "ordinary", 1), /Cumulative/);
  assert.throws(() => new Budget(root, "too-large", 5 * USD + 1, 30 * USD), /Batch exceeds/);
  assert.throws(() => new Budget(root, "unknown", 1, 31 * USD), /Invalid cumulative/);
  const extension = new Budget(root, "last", 5 * USD, 30 * USD);
  extension.reserve("request", 5 * USD)(5 * USD);
  extension.close();
  assert.deepEqual(spend(root), { settled: 25 * USD, uncertain: 5 * USD, total: 30 * USD });
  assert.throws(() => new Budget(root, "exhausted", 1, 30 * USD), /Cumulative/);
});

test("every original research assignment has one corrected live trace with the opposite order on repeat", () => {
  const { rows, live } = fullStudy();
  assert.deepEqual([...tasks].sort(), [...freshNames].sort());
  assert.equal(live.length, 15);
  assert.equal(rows.length, 64);
  assert.equal(rows.filter((d) => d.first === "api").length, 32);
  assert.equal(live.flatMap((b) => b.packets).length, 128);
  assert.equal(
    live.every((b) => b.manifest.design.mode === "live" && b.manifest.design.model === "gpt-6.1-terra"),
    true,
  );
  for (const p of providers)
    for (const t of tasks) {
      const sample = rows.filter((d) => d.provider === p && d.task === t);
      assert.deepEqual(
        sample.map((d) => d.round),
        [1, 2],
      );
      assert.notEqual(sample[0].first, sample[1].first);
    }
  const csv = readFileSync("reports/web-search/runs.csv", "utf8").trim().split("\n").slice(1);
  assert.equal(csv.length, 128);
  assert.deepEqual(
    csv.map((r) => r.split(",")[0]).sort(),
    rows.flatMap((d) => [d.api.session, d.mcp.session]).sort(),
  );
  assert.equal(resources(rows, "api").charge + resources(rows, "mcp").charge, summary(rows).cost);
  assert.throws(() => checkMatrix(rows.slice(0, 32)), /Incomplete/);
  assert.throws(() => checkMatrix([...rows.slice(0, -1), rows[0]]), /duplicate/);
  const bad = structuredClone(rows);
  bad[0].api.traceHash = bad[0].mcp.traceHash;
  assert.throws(() => checkMatrix(bad), /Reused/);
  const second = rows.find((d) => d.round === 2)!;
  assert.throws(
    () =>
      checkMatrix(
        rows.map((d) => (d === second ? { ...d, first: d.first === "api" ? "mcp" : "api" } : d)),
      ),
    /reverse/,
  );
});
