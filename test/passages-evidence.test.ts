import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { current, previous, USD } from "../src/budget.ts";
import { digest } from "../src/core.ts";
import { replayArchive, accounting } from "../src/passages/archive.ts";
import { verify } from "../src/passages/batch.ts";
import { verifyEntry } from "../src/passages/record.ts";
import { data, sum, sheet, paired, differences, series, disagreement } from "../src/passages/metrics.ts";
import { modes } from "../src/passages/plan.ts";
import { report } from "../src/passages/report.ts";
import { names, prompts } from "../src/passages/tasks.ts";
import { explain } from "../src/passages/explain.ts";
import { review } from "../src/passages/review.ts";
import { recompute } from "../src/passages/derive.ts";

const { index, batches, rows } = replayArchive("evidence/passages");
const results = data(rows, batches),
  primary = results.filter((r) => series(r) === "primary");
const get = (label: string, id: string) => rows.find((r) => r.label === label && r.job.id === id)!;
const row = (label: string, id: string) => results.find((r) => r.label === label && r.trial === id)!;

test("every saved assignment reproduces the published CSV and tables", () => {
  assert.equal(rows.length, 240);
  assert.equal(batches.length, 11);
  assert.equal(index.probe?.results.length, 6);
  const groups = Map.groupBy(results, series);
  assert.deepEqual(Object.fromEntries([...groups].map(([k, g]) => [k, g.length])), {
    primary: 144,
    earlier: 48,
    smoke: 12,
    clear: 12,
    small: 24,
  });
  for (const r of results) {
    assert.equal(r.model, series(r) === "earlier" ? previous : current);
    assert.equal(r.bound + r.unbound, r.supplied);
    assert.equal(r.supported, r.validRefs + r.validCopies);
    assert.ok(r.validRefs <= r.resolved && r.resolved <= r.refs && r.refs <= r.required);
    assert.ok(r.visible <= r.conveyed && r.conveyed <= r.acquired && r.acquired <= r.required);
    assert.ok(r.correct >= r.supported && r.correct - r.supported === r.correctUnsupported);
    assert.ok(r.strict <= r.semantic && r.strict <= r.linkedResult);
    assert.equal(r.markerBytes, r.labels * 10);
    assert.equal(r.output, r.answerTokens + r.otherTokens);
    assert.equal(r.strict + r.strictGained - r.strictLost, r.recomputedStrict);
    assert.equal(Math.round((r.settledUSD + r.reservedUSD) * USD), Math.round(r.totalUSD * USD));
    if (r.mode === "plain") assert.equal(r.labels + r.markerBytes + r.clippedBytes + r.displaced, 0);
  }
  assert.equal(sheet(results), readFileSync("reports/passages.csv", "utf8"));
  assert.equal(report(results), readFileSync("reports/passages-tables.md", "utf8"));
});

test("three primary rounds are complete, paired within batch, and independent of development checks", () => {
  for (const path of ["api", "mcp"]) {
    const group = primary.filter((r) => r.channel === path);
    for (const mode of modes) {
      const arm = group.filter((r) => r.mode === mode);
      assert.equal(arm.length, 24);
      assert.equal(sum(arm, "required"), 72);
      assert.equal(disagreement(arm).pairs, 24);
      for (const name of names)
        assert.deepEqual(
          arm
            .filter((r) => r.task === name)
            .map((r) => r.round)
            .sort(),
          [1, 2, 3],
        );
    }
    const pairs = paired(group, "mode", "plain", "point");
    const d = differences(group, "mode", "plain", "point");
    assert.equal(pairs.length, 24);
    assert.equal(d.both + d.gained + d.lost + d.neither, 24);
    assert.equal(
      d.both + d.gained,
      sum(
        group.filter((r) => r.mode === "point"),
        "strict",
      ),
    );
    assert.equal(
      d.both + d.lost,
      sum(
        group.filter((r) => r.mode === "plain"),
        "strict",
      ),
    );
    assert.ok(d.dropTask && d.dropFamily);
    assert.throws(
      () =>
        paired(
          group.filter((r) => r !== pairs[0].first),
          "mode",
          "plain",
          "point",
        ),
      /Missing/,
    );
    assert.throws(() => paired([...group, pairs[0].first], "mode", "plain", "point"), /repeated/);
  }
  for (const mode of modes)
    assert.equal(
      differences(
        primary.filter((r) => r.mode === mode),
        "channel",
        "api",
        "mcp",
      ).n,
      24,
    );
});

test("headline comparisons and post hoc sensitivities preserve their denominators", () => {
  const point = primary.filter((r) => r.mode === "point");
  assert.deepEqual(
    [sum(point, "refs"), sum(point, "resolved"), sum(point, "validRefs"), sum(point, "validCopies")],
    [127, 127, 112, 4],
  );
  for (const [path, expected] of [
    [
      "api",
      [
        [12, 12],
        [16, 17],
        [11, 13],
      ],
    ],
    [
      "mcp",
      [
        [12, 12],
        [11, 11],
        [9, 10],
      ],
    ],
  ] as const) {
    assert.deepEqual(
      modes.map((mode) => {
        const group = primary.filter((r) => r.mode === mode && r.channel === path);
        return [sum(group, "strict"), sum(group, "singleStrict")];
      }),
      expected,
    );
  }
  assert.deepEqual(
    [
      sum(primary, "allSupported"),
      sum(primary, "groundedDecisionError"),
      sum(primary, "strict"),
      sum(primary, "recomputedStrict"),
    ],
    [93, 18, 71, 85],
  );
  assert.equal(sum(primary, "displaced"), 0);
  assert.equal(sum(primary, "removableStop"), 1);
  const example = get("flow-r1b", "vintage-api-point");
  assert.equal(row(example.label, example.job.id).singleStrict, 1);
  assert.equal(example.verdict.pass, false);
  assert.ok(example.entry.alternateOpening?.selected);
  const bad = structuredClone(example.entry);
  bad.alternateOpening!.selected!.action = bad.packet.stages[0].end;
  assert.throws(() => verifyEntry(bad, example.job, example.label));
});

test("the earlier snapshot cannot cite an example ID as evidence", () => {
  const r = get("flow-old-b", "revision-api-point");
  const { entry, job } = r;
  const id = JSON.parse(entry.packet.stages[0].answer).june_initial.ref;
  assert.ok(prompts(job.task, job.mode, job.contract)[0].includes(id));
  assert.equal(entry.pages.length, 0);
  assert.equal(entry.frames.flatMap((f) => f.ids).length, 0);
  assert.ok(
    !r.verdict.pass && r.verdict.fields.every((f) => f.defect === "unresolved ID" && !f.delivered),
  );
  const earlier = results.filter((x) => series(x) === "earlier");
  assert.deepEqual(
    [sum(earlier, "strict"), sum(earlier, "wrongKeys"), sum(earlier, "refs"), sum(earlier, "resolved")],
    [9, 35, 29, 27],
  );
});

test("real examples distinguish identity, support, and a derivation from correct premises", () => {
  const answer = get("flow-r1a", "ballot-api-point");
  const before = digest(answer);
  assert.ok(answer.verdict.fields.every((f) => f.supported));
  assert.ok(!answer.verdict.decision && !answer.verdict.pass);
  const check = recompute(answer);
  assert.equal(check.original, "50");
  assert.equal(check.computed, "75");
  assert.ok(check.after.pass);
  assert.equal(digest(answer), before);
  const roster = recompute(get("flow-r2a", "registry-api-point"));
  assert.equal(roster.computed, "3.46.0,3.46.1");
  assert.equal(row("flow-r2a", "registry-api-point").rosterExtra, 1);
  assert.equal(row("flow-r1a", "twins-api-marked").copiedLabels, 4);
  const payroll = row("flow-clear", "revision-mcp-point");
  assert.equal(payroll.resolved, 2);
  assert.equal(payroll.validRefs, 1);
  assert.equal(payroll.wrongBoundPassage, 1);
  assert.equal(payroll.visibleUnsupportedResult, 1);
  const py = row("flow-clear", "repair-mcp-point");
  assert.equal(py.wrongBound, 1);
  assert.equal(py.unbound, 0);
  assert.match(explain(get("flow-clear", "revision-mcp-point")), /wrong passage/);
});

test("interrupted work, client reservations and all committed charges are separate", () => {
  const totals = accounting(batches, index.probe?.charge);
  assert.equal(totals.probe, 18_000_000);
  assert.equal(totals.held, Math.round(sum(results, "reservedUSD") * USD));
  assert.equal(totals.attempts, Math.round(sum(results, "totalUSD") * USD));
  assert.equal(totals.attempts + totals.probe, index.charge);
  assert.equal(totals.settled + totals.uncertain, totals.total);
  const first = batches.find((b) => b.manifest.design.label === "flow-r1a")!;
  assert.equal(first.resumes?.[0].next, "repair-api-point");
  assert.equal(first.resumes?.[0].uncertain, 21_447_000);
  const stopped = row("flow-r1b", "vintage-mcp-marked");
  assert.equal(stopped.reservedUSD, 0.007);
  assert.equal(stopped.inputStop, 1);
  assert.equal(stopped.removableStop, 1);
  assert.equal(stopped.strict, 0);
});

test("evidence replay rejects changed prompts, labels, witnesses, cost and rolled forward data", () => {
  const { job, entry, label } = get("flow-r1a", "ballot-api-point");
  const verifyChange = (mutate: (e: typeof entry) => void) => {
    const altered = structuredClone(entry);
    mutate(altered);
    assert.throws(() => verifyEntry(altered, job, label));
  };
  verifyChange((e) => (e.input = digest("another question")));
  verifyChange((e) => e.charge++);
  verifyChange((e) => e.frames[0].overhead++);
  verifyChange((e) => (e.packet.stages[0].claims.sep_cut.selected!.quote = "altered"));
  verifyChange((e) => (e.packet.stages[0].end = e.frames.length));
  verifyChange((e) => (e.packet.stages[0].claims.sep_cut.selected!.hit = 999));
  const b = structuredClone(batches[0]);
  b.entries.splice(0, 1);
  assert.throws(() => verify(b), /incomplete/);
});

test("masked pairs retain submissions, hide grades and balance sides independently of performance", () => {
  const rs = rows.filter((r) => ["flow-r1a", "flow-r1b"].includes(r.label));
  for (const within of ["api", "mcp", ...modes]) {
    const cards = review(rs, within, 1, "fixed");
    assert.equal(cards.length, 8);
    const isA = within === "api" || within === "mcp" ? "-plain" : "-api-";
    assert.equal(cards.filter((c) => c.key.A.includes(isA)).length, 4);
    assert.deepEqual(cards, review(rs.toReversed(), within, 1, "fixed"));
    for (const { A, B } of cards) {
      assert.deepEqual(
        A.map((s) => s.request),
        B.map((s) => s.request),
      );
      assert.doesNotMatch(
        JSON.stringify([A, B]),
        /"(?:ref|grade|model|job|verdict|mode|channel|expected|offered|acquired|pass|strict|supported)"\s*:/,
      );
    }
  }
  const c = review(rs, "api", 1, "fixed").find((c) =>
    [c.key.A, c.key.B].some((k) => k.endsWith("/ballot-api-point")),
  )!;
  const answer = c.key.A.endsWith("-point") ? c.A : c.B;
  assert.equal(answer[1].decision, "50");
  assert.match(answer[0].fields[0].url ?? "", /federalreserve\.gov/);
  assert.throws(() => review(rs.slice(12), "api", 1, "fixed"), /complete primary round/);
});
