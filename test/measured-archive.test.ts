import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { read, digest } from "../src/core.ts";
import { limits, USD } from "../src/budget.ts";
import { checkAdmissions } from "../src/counting.ts";
import { replayArchive } from "../src/passages/archive.ts";
import { verifyBatch } from "../src/passages/batch.ts";
import { sheet } from "../src/passages/metrics.ts";
import { verifyEntry } from "../src/passages/record.ts";
import { experiment, study, paired } from "../src/services/study.ts";
import { results, checkSchedule } from "../src/services/measured.ts";
import { contrasts, measuredTables } from "../src/services/measured-tables.ts";
import { explorer, explorerData } from "../src/services/explorer.ts";
import { verifyReplies, type Checks } from "../src/services/fidelity.ts";
import { verifyOrder, type Order } from "../src/services/order.ts";
import { verifyAudit, type LiteralAudit } from "../src/services/literal-audit.ts";
import { population, verifySensitivity, unbox, type Sensitivity } from "../src/services/sensitivity.ts";
import { errorStamp } from "../src/services/rehearse.ts";
const dir = "evidence/measured";
const report = (name: string) => readFileSync("reports/" + name, "utf8");
const { batches, index } = replayArchive(dir, experiment);
const run = results(batches);
const { trials, rows, counts, money } = run;
const primary = trials.filter((t) => t.cohort === "fresh");
const proofs = read<Checks>(dir + "/fidelity.json"),
  order = read<Order>(dir + "/order.json");

test("the entire frozen schedule ran in both orders with separate pilot and controls", () => {
  checkSchedule(batches, true);
  assert.equal(batches.length, 20);
  assert.equal(trials.length, 156);
  assert.equal(run.paired.length, 78);
  assert.deepEqual(
    ["measured-pilot", "measured-control", "fresh"].map(
      (name) => trials.filter((t) => t.cohort === name).length,
    ),
    [4, 24, 128],
  );
  assert.equal(new Set(rows.map((r) => r.entry.rawHash)).size, 156);
  assert.throws(() => checkSchedule(batches.slice(0, -1), true), /Incomplete/);
  assert.throws(() => checkSchedule(batches.slice(1)), /schedule/);
  assert.throws(() => checkSchedule([]), /length/);
  assert.throws(() => checkSchedule(batches.toReversed(), true), /schedule/);
  const altered = structuredClone(batches);
  altered[1].entries[0].policy = digest("new tools");
  assert.throws(() => checkSchedule(altered, true), /policy/);
  for (const s of contrasts(primary)) {
    assert.equal(s.matched.length, 16);
    assert.equal(s.omitted.length, 4);
    assert.ok(s.omitted.every((o) => o.remaining === 12));
    for (const subset of Map.groupBy(s.trials, (x) => x.task + "/" + x.channel).values()) {
      assert.deepEqual(
        subset.map((x) => x.round),
        [1, 2],
      );
      assert.equal(subset[0].firstInPair + subset[1].firstInPair, 1);
    }
  }
  for (const t of trials) {
    assert.ok(t.input <= limits.input && t.output <= limits.output && t.requests <= 8);
    assert.ok(
      t.acquired >= t.conveyed &&
        t.conveyed >= t.prepared &&
        t.prepared >= t.visible &&
        t.visible >= t.supported,
    );
    assert.equal(t.legacy, t.threatened ? 0 : t.countOnly);
    assert.equal(t.literalOnly, t.threatened ? 0 : t.strict);
    assert.ok(t.gainedByAdmission >= 0 && t.gainedByLiteral >= 0);
    assert.ok(t.continuedWorkUSD <= t.workloadUSD);
    if (!t.allowed) assert.equal(t.continuedWorkUSD, 0);
  }
});
test("the reported pair counts, rule effects and sensitivity to topic choice follow from the evidence", () => {
  const summaries = contrasts(trials)
    .map((s) =>
      [
        s.cohort,
        s.provider,
        ...s.byPath.flatMap((p) => [p.legacy, p.countOnly, p.literalOnly, p.passes]),
      ].join("/"),
    )
    .sort();
  assert.deepEqual(summaries, [
    "fresh/exa/9/9/9/9/8/9/8/9",
    "fresh/firecrawl/6/6/6/6/7/9/7/9",
    "fresh/perplexity/10/11/10/11/4/6/4/6",
    "fresh/tavily/4/5/5/6/7/7/7/7",
    "measured-control/firecrawl/5/5/6/6/3/5/3/5",
    "measured-pilot/firecrawl/0/0/0/0/1/1/1/1",
  ]);
  const fc = contrasts(primary).find((s) => s.provider === "firecrawl")!;
  assert.deepEqual(
    fc.omitted.find((o) => o.family === "python.org"),
    { family: "python.org", remaining: 12, api: 6, mcp: 6, delta: 0 },
  );
  assert.deepEqual(
    fc.trials.filter((t) => t.gainedByAdmission).map((t) => t.task),
    ["python312", "python312"],
  );
  assert.equal(primary.filter((t) => t.groundedDecisionError).length, 9);
  assert.equal(primary.filter((t) => t.derivationGain).length, 8);
  assert.equal(primary.filter((t) => t.derivationLoss).length, 0);
  assert.equal(primary.filter((t) => t.serverLoss).length, 0);
  assert.equal(money.total, 5944849100);
  assert.equal(money.settled, 4451441350);
  assert.equal(counts.length, 38);
  assert.equal(counts.filter((c) => c.outcome === "executed").length, 35);
});
test("admission receipts, caps, recovery charges and archived responses are mutually consistent", () => {
  assert.ok(counts.length > 0);
  for (const c of counts) {
    assert.ok(c.prior + c.forecast > limits.input);
    assert.equal(c.remaining, limits.input - c.prior - c.measured);
    if (c.outcome === "executed") assert.ok(c.actual === c.measured && c.remaining >= 0);
    else if (c.outcome === "over budget") assert.ok(c.actual === "" && c.remaining < 0);
  }
  const i = rows.findIndex((r) => r.entry.admissions?.some((c) => c.turn < r.entry.turns.length));
  const r = rows[i],
    a = structuredClone(r.entry);
  a.admissions![0].count--;
  assert.throws(() => checkAdmissions(a.turns, a.admissions!, a.packet.reason), /differ|measurement/);
  const lost = structuredClone(r.entry);
  lost.admissions!.shift();
  assert.throws(() => checkAdmissions(lost.turns, lost.admissions!, lost.packet.reason), /measurement/);
  const extra = structuredClone(r.entry);
  extra.admissions!.push(extra.admissions![0]);
  assert.throws(() => checkAdmissions(extra.turns, extra.admissions!, extra.packet.reason), /receipt/);
  const over = rows.find((x) => x.entry.packet.reason === "input admission")!;
  const entry = structuredClone(over.entry);
  entry.admissionOver++;
  assert.throws(() => verifyEntry(entry, over.job, over.label, study(paired(over.job))), /input excess/);
  const changed = structuredClone(batches.find((b) => b.resumes?.some((r) => r.restored))!);
  const restored = changed.resumes!.find((r) => r.restored)!.restored!;
  restored.charge++;
  assert.throws(() => verifyBatch(changed, experiment), /restored/);
  const missing = structuredClone(batches.find((b) => b.resumes?.some((r) => r.restored))!);
  delete missing.entries.find((e) => e.parameterErrors)!.parameterErrors;
  assert.throws(() => verifyBatch(missing, experiment), /restored/);
  const job = trials.find(
    (t) => t.label === "ma-python312-1" && t.provider === "firecrawl" && t.channel === "mcp",
  )!;
  assert.deepEqual([job.legacy, job.strict, job.allowed, job.input], [0, 1, 3, 63789]);
  assert.equal(money.attempts, index.charge);
  assert.equal(money.total, money.uncertain + money.settled);
  assert.equal(money.total, money.attempts + money.interrupted + money.overhead);
  assert.equal(run.held, Math.round(counts.reduce((s, c) => s + c.holdUSD, 0) * USD));
  assert.equal(
    money.attempts,
    Math.round(trials.reduce((s, t) => s + t.workloadUSD + t.countHoldUSD, 0) * USD),
  );
  assert.equal(
    money.held,
    Math.round(trials.reduce((s, t) => s + t.serviceHoldUSD + t.countHoldUSD, 0) * USD),
  );
});

test("generated tables, CSVs, fidelity samples, source order and explorer match replay", () => {
  assert.equal(index.supplementHash, digest({ samples: proofs, order }));
  assert.equal(report("measured-tables.md"), measuredTables(trials));
  assert.equal(report("measured.csv"), sheet(trials));
  assert.equal(report("measured-admission.csv"), sheet(counts));
  assert.equal(report("measured-url-order.csv"), sheet(verifyOrder(rows, trials, order)));
  assert.equal(report("measured-fidelity.csv"), sheet(verifyReplies(rows, trials, proofs)));
  const html = explorer(run),
    pairs = explorerData(run);
  assert.equal(report("measured.html"), html);
  assert.equal(pairs.length, 76);
  assert.ok(
    pairs.every(
      (p) =>
        p.paths.length === 2 && p.paths.every((h) => h.scores.length === 4 && h.fields.length === 3),
    ),
  );
  assert.ok(!html.includes("__BENCHMARK_EVIDENCE__"));
  const data = html.match(/<script type="application\/json" id="records">([\s\S]*?)<\/script>/)![1];
  assert.deepEqual(JSON.parse(data), pairs);
  assert.ok(!data.includes("<"));
  assert.equal(report("measured-playback.csv").trimEnd().split("\n").length, 157);
  for (const [i, r] of rows.entries()) {
    const line = report("measured-playback.csv")
      .trimEnd()
      .split("\n")
      [i + 1].split(",")
      .map((x) => x.replaceAll('"', ""));
    const e = r.entry;
    assert.deepEqual(line.slice(0, 3), [r.label, r.job.id, e.rawHash]);
    assert.deepEqual(line.slice(3, 8).map(Number), [
      e.turns.length,
      e.admissions!.length,
      e.pages.filter((p) => p.basis !== "blocked").length,
      e.replies.length,
      e.frames.length,
    ]);
    assert.equal(Number(line[9]), +r.verdict.pass);
    assert.ok(
      Number(line[8]) === 0 ||
        (paired(r.job).provider === "exa" &&
          r.job.channel === "mcp" &&
          e.pages.some((p) => p.status === 400)),
    );
  }
});
test("only a specific Exa error clock is volatile in private playback", () => {
  const s = "web_search_advanced_exa error (400): exa HTTP 400\nTimestamp: 2026-12-18T02:17:04.092Z";
  assert.ok(errorStamp(s, s.replace("092Z", "022Z")));
  assert.ok(!errorStamp(s, s.replace("400", "403")));
  assert.ok(!errorStamp(s, s + " extra"));
});
test("a historical quotation audit retains all prior cohorts, only one main completion changes", () => {
  const { audit, hash } = read<{ hash: string; audit: LiteralAudit }>("evidence/services-literal.json");
  assert.equal(digest(audit), hash);
  const g = verifyAudit(audit);
  assert.equal(report("services-literal.csv"), sheet(g));
  assert.equal(g.length, 124);
  const main = g.filter((t) => t.cohort === "main");
  assert.equal(main.length, 96);
  assert.equal(
    main.reduce((s, t) => s + t.after - t.before, 0),
    11,
  );
  assert.deepEqual(
    main.filter((t) => t.original !== t.revised).map((r) => r.trial),
    ["tavily-runtime-api"],
  );
  const changed = structuredClone(audit);
  changed.records.find((t) => t.changes.length)!.changes[0].witness.display = 999;
  assert.throws(() => verifyAudit(changed));
});
test("BLS sensitivity requires an eligible claim and a timely witness", () => {
  const { audit, hash } = read<{ hash: string; audit: Sensitivity }>(
    "evidence/measured-sensitivity.json",
  );
  assert.equal(digest(audit), hash);
  const items = population();
  const g = verifySensitivity(items, audit);
  assert.equal(report("measured-sensitivity.csv"), sheet(g));
  assert.ok(g.every((t) => t.withAlternate >= t.borderOnly && t.borderOnly >= t.original));
  assert.equal(g.filter((t) => t.label === "ma-employment-1" && t.borderOnly > t.original).length, 7);
  assert.ok(!g.find((t) => t.label === "ma-pilot" && t.channel === "mcp")!.additionalProof);
  assert.equal(unbox("a | | b x | y"), "a b x | y");
  const changed = structuredClone(audit);
  changed.find((r) => r.witness)!.witness!.display = 999;
  assert.throws(() => verifySensitivity(items, changed), /witness/);
});
