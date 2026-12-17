import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { replay } from "../src/archive.ts";
import { current, previous, USD } from "../src/budget.ts";
import { read, digest } from "../src/core.ts";
import { verifyBatch, type Batch } from "../src/evidence.ts";
import { blocks, csv, disagreements, metrics, pairs, type Metric } from "../src/metrics.ts";
import { scoreReference } from "../src/references.ts";
import { explain } from "../src/explain.ts";

const { index, rows } = replay("evidence");
const sheet = metrics(rows);

test("selecting repeats preserves within-task disagreement and rejects duplicate or incompatible blocks", () => {
  const rs = metrics(blocks(rows, ["d-live-1", "d-live-2", "d-live-3"]));
  assert.equal(rs.length, 24);
  for (const [model, changed] of [
    [previous, 4],
    [current, 2],
  ] as const)
    assert.deepEqual(disagreements(rs.filter((r) => r.arm === "api" && r.model === model)), {
      changed,
      compared: 6,
    });
  assert.throws(() => blocks(rows, ["d-live-1", "d-live-1"]), /distinct/);
  assert.throws(() => blocks(rows, ["d-live-1", "b-initial"]), /Cannot pool/);
  assert.throws(() => blocks(rows, ["c-cue-1", "c-transient"]), /Cannot pool/);
  assert.throws(() => blocks(rows, ["missing"]), /Unknown batch/);
  assert.equal(blocks(rows, ["d-frozen-1", "d-frozen-2"]).length, 12);
});

test("a short explanation keeps the verdict, the submitted authority and the previously available evidence separate", () => {
  const summaries = new Map(rows.map((r) => [r.label + "/" + r.e.id, explain(r)]));
  assert.equal(summaries.size, rows.length);
  for (const r of rows)
    assert.ok(summaries.get(r.label + "/" + r.e.id)!.startsWith(r.grade.pass ? "PASS" : "FAIL"));
  const wrong = summaries.get("d-live-2/python-mcp-new")!;
  assert.match(wrong, /3\/3 values correct · 2\/3 fields supported/);
  assert.match(wrong, /installer_version wrong authority/);
  assert.match(
    wrong,
    /installer_version · "3\.12\.10" · unsupported\n  Submitted .*python-31210.*\n  Required evidence · Exa request 1 → MCP action 1 → display 1\n  .*python-31211/,
  );
  assert.match(summaries.get("c-others/rill-A0-B1")!, /Original grade · FAIL/);
  assert.match(summaries.get("refs-2/api-copy-new")!, /unresolved citation/);
  assert.match(summaries.get("d-frozen-1/historical-old")!, /required sentence was unavailable/);
  assert.match(summaries.get("d-live-3/node-api-old")!, /No required passage/);
});
const sum = (rs: Metric[], key: keyof Metric) => rs.reduce((n, r) => n + Number(r[key]), 0);

test("the pilot replays without credentials and reproduces every published metric and charge", () => {
  assert.equal(index.batches.length, 21);
  assert.equal(rows.length, 193);
  assert.equal(sheet.length, 241);
  assert.equal(csv(sheet), readFileSync("reports/metrics.csv", "utf8"));
  const costs = sheet.reduce((s, r) => s + Math.round(USD * r.totalUSD), 0);
  assert.equal(costs + index.sources.reduce((s, c) => s + c.charge, 0), index.charge);
  assert.equal(index.charge, 1255151650);
  assert.equal(sum(sheet, "turns"), 762);
  assert.equal(sum(sheet, "exaRequests") + index.sources.length, 149);
  assert.equal(rows.filter((r) => r.grade.pass !== r.original.pass).length, 4);
  assert.ok(
    rows
      .filter((r) => r.grade.pass !== r.original.pass)
      .every((r) => r.e.id.startsWith("rill-") && !r.original.pass),
  );
});

test("missing, reordered, edited, mispriced and misattributed records are detected", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "proof-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const b = read<Batch>("evidence/b-initial.json");
  const original = structuredClone(b);
  const first = b.examples[0];
  assert.throws(() => verifyBatch({ ...b, examples: b.examples.slice(1) }), /Incomplete batch/);
  assert.throws(() => verifyBatch({ ...b, examples: b.examples.toReversed() }), /ID mismatch/);
  const badPrice = structuredClone(b);
  badPrice.examples[0].charge++;
  assert.throws(() => verifyBatch(badPrice), /charge mismatch/);
  assert.equal(first.proof.kind, "live");
  first.proof.packet.stages[0].available.release_date[0].display!.hash = "0".repeat(64);
  assert.throws(() => verifyBatch(b), /Display hash/);
  writeFileSync(
    join(dir, "index.json"),
    JSON.stringify({
      format: 1,
      sources: [],
      charge: b.charge,
      batches: [{ label: b.label, sha256: digest(original) }],
    }),
  );
  writeFileSync(join(dir, b.label + ".json"), JSON.stringify(b));
  assert.throws(() => replay(dir), /checksum/);
});

test("the three interleaved live blocks preserve both directions of disagreement and observed evidence", () => {
  const live = sheet.filter((r) => r.batch.startsWith("d-live-"));
  for (const [model, cells, available] of [
    [previous, [3, 2, 0, 1], 10],
    [current, [4, 1, 1, 0], 15],
  ] as const) {
    const group = live.filter((r) => r.model === model);
    const matched = pairs(group);
    assert.deepEqual(
      ["both", "mcp", "api", "neither"].map((c) => matched.filter((p) => p.cell === c).length),
      cells,
    );
    const mcp = group.filter((r) => r.arm === "mcp");
    for (const key of ["sourceAvailable", "replyAvailable", "displayAvailable"] as const)
      assert.equal(sum(mcp, key), 15);
    assert.equal(
      sum(
        group.filter((r) => r.arm === "api"),
        "displayAvailable",
      ),
      available,
    );
    assert.equal(sum(mcp, "supported"), 14);
  }
  assert.equal(sum(live, "ignoreQuoteLength") - sum(live, "strict"), 1);
  const printed = live.find((r) => r.batch === "d-live-3" && r.trial === "node-api-old")!;
  assert.equal(printed.exaRequests, 0);
  assert.equal(printed.strict, 0);
  const pages = rows.flatMap((r) =>
    r.label.startsWith("d-live-") && r.e.proof.kind === "live"
      ? r.e.proof.pages.filter((p) => p.basis !== "blocked")
      : [],
  );
  const shared = [...Map.groupBy(pages, (p) => digest([p.path, p.body])).values()].filter(
    (g) => g.length > 1,
  );
  assert.equal(shared.length, 8);
  assert.ok(shared.every((g) => new Set(g.map((p) => digest(p.hits))).size === 1));
});

test("reopening and completion diverge on the transient stress cases", () => {
  for (const [batch, duplicates, strict] of [
    ["c-cue", [29, 0], [7, 8]],
    ["c-transient", [30, 7], [6, 4]],
  ] as const) {
    const cleared = sheet.filter((r) => r.batch.startsWith(batch) && r.history === "B1");
    const groups = ["A3", "A3-cue"].map((arm) => cleared.filter((r) => r.arm === arm));
    assert.deepEqual(
      groups.map((g) => sum(g, "duplicateFetches")),
      duplicates,
    );
    assert.deepEqual(
      groups.map((g) => sum(g, "strict")),
      strict,
    );
    assert.ok(groups.every((g) => g.length === 8 && sum(g, "newCited") === 8));
  }
});

test("the omission loses the detail on both snapshots and preserves both controls", () => {
  for (const model of [previous, current]) {
    const rs = sheet.filter((r) => r.model === model && r.batch.startsWith("d-frozen-"));
    assert.equal(rs.length, 27);
    assert.equal(
      sum(
        rs.filter((r) => r.phase !== "detail"),
        "strict",
      ),
      18,
    );
    const detail = rs.filter((r) => r.phase === "detail");
    assert.deepEqual(
      ["full", "historical", "recoverable"].map((a) =>
        sum(
          detail.filter((r) => r.arm === a),
          "strict",
        ),
      ),
      [3, 0, 3],
    );
    assert.equal(sum(detail, "originalReads"), 3);
  }
  assert.equal(index.sources.length, 2);
  for (const s of index.sources)
    assert.deepEqual(s.probe.hasInstallerSentence, {
      full: true,
      historical: false,
      current: true,
      display: true,
    });
});

test("a successful pointer and a successful copy deliver the same object on the same table", () => {
  const records = rows.flatMap((r) => (r.e.proof.kind === "citations" ? [r.e.proof.packet] : []));
  const tables = Map.groupBy(records, (r) => r.indexHash);
  assert.equal(tables.size, 6);
  for (const group of tables.values()) {
    const grades = group.map(scoreReference);
    assert.equal(grades.length, 4);
    assert.ok(grades.every((g) => g.semantic && g.answerable));
    assert.equal(new Set(grades.filter((g) => g.pass).map((g) => digest(g.delivered))).size, 1);
  }
  const rs = sheet.filter((r) => r.kind === "citations");
  const groups = ["copy", "reference"].map((arm) => rs.filter((r) => r.arm === arm));
  assert.deepEqual(
    groups.map((g) => sum(g, "output")),
    [1362, 654],
  );
  assert.deepEqual(
    groups.map((g) => sum(g, "strict")),
    [11, 12],
  );
});
