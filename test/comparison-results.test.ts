import { test } from "node:test";
import assert from "node:assert/strict";
import { digest, read } from "../src/core.ts";
import { comparison, economics, queueValue, recoveryValue, sum } from "../src/comparison/results.ts";
import { csv, html } from "../src/comparison/report.ts";
import { replayLive, type Inventory } from "../src/comparison/live.ts";
import { compareContrasts, type Contrasts } from "../src/comparison/contrast.ts";
import { checkQueue, lists, loadFields, type Queue } from "../src/comparison/queue.ts";
import { replayOverhead, type Overhead } from "../src/comparison/overhead.ts";
import { openArchives } from "../src/terra/archive.ts";

// Frozen observations are regression expectations for this dated report.
// None of these counts is used as a scoring key by the runner.
const report = comparison();
test("the same opening tool cost recurs before retrieval and the matched renderings remain distinct", () => {
  assert.equal(report.firstTurns.length, 40);
  assert.equal(report.deliveries.length, 35);
  const expected = { exa: 846, firecrawl: 2261, tavily: 470, perplexity: 1053 };
  for (const row of report.providerRows) {
    const first = report.firstTurns.filter((x) => x.p === row.p);
    assert.equal(first.length, 10);
    assert.equal(new Set(first.map((x) => x.task)).size, 5);
    assert.ok(first.every((x) => x.additional === expected[row.p]));
  }
  const f = report.providerRows.find((x) => x.p === "firecrawl")!.overhead;
  assert.deepEqual([f.upstream, f.native, f.direct, f.mcp], [48648, 100390, 51800, 51821]);
  const data = read<Overhead>("evidence/comparison/overhead.json");
  data.menus[0].tools[0].description += " changed";
  data.seal = digest([data.menus, data.deliveries]);
  const prior = openArchives();
  assert.throws(() => replayOverhead(data, prior, []), /Opening request drift/);
});
test("all paired orders, deadlines, costs and prior task denominators reconcile", () => {
  assert.equal(report.live.length, 16);
  assert.deepEqual(
    [report.totals.both, report.totals.apiOnly, report.totals.mcpOnly, report.totals.neither],
    [8, 0, 0, 0],
  );
  assert.equal(
    report.live.flatMap((x) => x.claims.filter((c) => c.grounded && c.proof && c.url)).length,
    96,
  );
  assert.equal(
    sum(report.history, (x) => x.calls),
    200,
  );
  assert.deepEqual(
    (["upstream", "direct", "mcp", "fields"] as const).map((k) => sum(report.history, (x) => x[k])),
    [184, 184, 184, 192],
  );
  assert.equal(report.history.filter((x) => x.submitted < 2).length, 2);
  const charges =
    sum(report.live, (x) => x.total) +
    sum(report.audits, (x) => x.inference) +
    sum(report.queue, (x) => x.inference) +
    sum(report.recovery, (x) => x.inference);
  assert.equal(charges, 1_038_231_300);
  assert.equal(
    charges,
    sum(report.bill, (x) => x.charge),
  );
  assert.equal(
    sum(report.live, (x) => x.total),
    report.totals.live,
  );
  const net = sum(report.paired, (x) => x.delta);
  assert.equal(net, 19_049_100);
  assert.equal(
    sum(
      report.paired.filter((x) => x.round !== 1 || x.p !== "tavily"),
      (x) => x.delta,
    ),
    -50_886_550,
  );
  assert.ok(economics(report, 0, "exa").saving > 0 && economics(report, 0, "firecrawl").saving < 0);
  for (const { p } of report.providerRows) {
    const starts = report.live.filter((x) => x.provider === p && x.first);
    assert.deepEqual(starts.map((x) => x.channel).sort(), ["api", "mcp"]);
  }
});
test("queue and search controls separate abstentions from fabricated and correct facts", () => {
  assert.deepEqual(
    report.arms.map((x) => [x.urls, x.ids, x.idAbstentions, x.probeOpens]),
    [
      [10, 10, 0, 0],
      [10, 4, 6, 0],
      [10, 10, 0, 6],
    ],
  );
  assert.deepEqual(
    report.arms.map((x) => [x.counts, x.complete, x.abstentions, x.unsupported, x.opens]),
    [
      [7, 7, 0, 0, 0],
      [7, 0, 7, 0, 0],
      [7, 7, 0, 0, 7],
    ],
  );
  assert.equal(
    sum(report.scores, (v) => v.length),
    54,
  );
  const direct = report.queue.filter((x) => x.arm === "api");
  assert.equal(
    sum(direct, (x) => x.expected.length),
    13,
  );
  assert.equal(direct.filter((x) => x.submitted?.length === 0).length, 2);
  for (const a of direct) {
    const b = report.queue.filter((x) => x.index === a.index);
    assert.equal(new Set(b.map((x) => x.responseHash)).size, 1);
    assert.deepEqual(b.map((x) => x.arm).sort(), ["api", "mcp", "reopen"]);
  }
});
test("changing only a score can reverse the correct action with an identical delivered observation", () => {
  const v = report.contrasts.find((x) => x.variant === "score")!;
  assert.deepEqual([v.before, v.after, v.api, v.native, v.mcp], [[1], [], true, false, false]);
  assert.deepEqual(
    report.contrasts.filter((x) => x.variant === "id" && x.native).map((x) => x.mode),
    ["advanced", "firecrawl"],
  );
  const data = read<Contrasts>("evidence/comparison/contrasts.json");
  for (const row of data.cases.filter((c) => c.variant !== "base")) {
    const base = data.cases.find((c) => c.mode === row.mode && c.variant === "base")!;
    const changes = (a: unknown, b: unknown): number => {
      if (a && b && typeof a === "object" && typeof b === "object") {
        assert.deepEqual(Object.keys(a), Object.keys(b));
        return sum(Object.keys(a), (k) =>
          changes((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
        );
      }
      return Number(a !== b);
    };
    assert.equal(changes(base.raw, row.raw), row.variant === "repeat" ? 0 : 1);
  }
  data.cases.find((x) => x.variant === "score")!.raw.query = "changed";
  data.seal = digest(data.cases);
  assert.throws(() => compareContrasts(data), /contrast input/);
});
test("reordering jobs or changing published charges is detected even with a recomputed packet seal", () => {
  const data = read<Inventory>("evidence/comparison/inventory2.json");
  const { seal, ...rest } = data;
  assert.equal(seal, digest(rest));
  rest.packets.reverse();
  assert.throws(() => replayLive({ ...rest, seal: digest(rest) }), /live plan/);
  const queue = read<Queue>("evidence/comparison/queue.json");
  const { seal: original, ...q } = queue;
  assert.equal(original, digest(q));
  q.charge++;
  assert.throws(
    () => checkQueue({ ...q, seal: digest(q) }, lists(loadFields()).multi),
    /charge mismatch/,
  );
});
test("savings are conditional on the correct intervention, history and source lifetime", () => {
  assert.deepEqual(
    report.interruption.map((x) => [x.pass, x.repeated, x.failed]),
    [
      [4, 0, 0],
      [4, 0, 0],
      [4, 15, 0],
      [4, 0, 0],
      [4, 0, 0],
      [4, 0, 0],
      [0, 13, 13],
      [4, 0, 0],
    ],
  );
  assert.equal(recoveryValue(report, 0).premium, 0.00158225);
  assert.equal(queueValue(report, 0).premium, 0.0313455);
  for (const value of [recoveryValue, queueValue]) {
    assert.ok(Math.abs(value(report, value(report, 0).breakEven).saving) < 1e-12);
    assert.ok(value(report, 0).saving < 0);
    assert.ok(value(report, 0.01).saving > 0);
    assert.throws(() => value(report, -1));
    assert.throws(() => value(report, NaN));
  }
});
test("the offline report cannot turn evidence into a script or a spreadsheet formula", () => {
  const r = structuredClone(report);
  r.live[0].claims[0].proof = "</script><script>1</script>";
  const markup = html(r);
  assert.ok(!markup.includes("</script><script>1"));
  assert.ok(markup.includes("\\u003c/script>"));
  assert.throws(() => csv([{ text: "  =1+2" }]), /Unsafe/);
});
