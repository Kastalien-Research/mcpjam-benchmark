import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Infer, type Reply, visible } from "../src/agent.ts";
import { Budget, current, inferenceCost, USD } from "../src/budget.ts";
import { digest, bytes } from "../src/core.ts";
import { Gateway, price } from "../src/live/gateway.ts";
import { normalize } from "../src/live/grade.ts";
import { archivePages, page, urls } from "../src/passages/sources.ts";
import { design } from "../src/passages/batch.ts";
import { grade, project, displaced, type Evidence, type Packet } from "../src/passages/grade.ts";
import { type Hit, render, maxDisplay } from "../src/passages/index.ts";
import { plan, modes } from "../src/passages/plan.ts";
import { summarizeRaw, verifyEntry } from "../src/passages/record.ts";
import { runWorkflow } from "../src/passages/trial.ts";
import { jobCase, names, prompts } from "../src/passages/tasks.ts";

const { py4, py5 } = urls;
test("clarifying the reference contract leaves both copying arms and all task questions fixed", () => {
  const pilot = plan("smoke", 1, "source-v1"),
    clear = plan("clear", 1, "source-v1");
  for (const [i, j] of pilot.entries()) {
    assert.equal(j.id, clear[i].id);
    const a = prompts(j.task, j.mode, j.contract),
      b = prompts(j.task, j.mode, clear[i].contract);
    if (j.mode === "point") {
      assert.notDeepEqual(a, b);
      for (const n of [0, 1]) assert.equal(a[n].split("\n")[0], b[n].split("\n")[0]);
    } else assert.deepEqual(a, b);
  }
});
const d1 = "Release date: June 3, 2025",
  d2 = "Release date: June 11, 2025";
const fix =
  "This release contains several unintended regressions, which are fixed in the next 3.13 release, 3.13.5.";
const body = d1 + "\n\n" + fix;
const hit = (url: string, text: string): Hit => ({
  url,
  exchange: 0,
  hit: 0,
  hash: digest({ url, text }),
  sections: [text],
});

test("three rotated positions per task and path, no pooled smoke jobs or hidden decision keys", () => {
  assert.equal(names.length, 8);
  assert.equal(
    names
      .map((n) => Object.keys({ ...jobCase(n).opening.facts, ...jobCase(n).followup.facts }).length)
      .reduce((a, b) => a + b),
    24,
  );
  for (const model of ["", "earlier"]) {
    const rounds = [1, 2, 3].map((i) =>
      (model ? ["earlier1", "earlier2"] : ["first", "second"]).flatMap((s) => {
        const d = design("trial", s, i, "source-v1");
        assert.ok(d.cap < 5 * USD);
        return d.jobs;
      }),
    );
    for (const jobs of rounds) assert.equal(new Set(jobs.map((j) => j.id)).size, 48);
    for (const job of rounds[0]) {
      const positions = rounds.map((jobs) =>
        jobs
          .filter((j) => j.task === job.task && j.channel === job.channel)
          .findIndex((j) => j.mode === job.mode),
      );
      assert.deepEqual(positions.toSorted(), [0, 1, 2]);
    }
  }
  assert.equal(design("trial", "smoke", 1, "a").cap, 1_896_000_000);
});
test("response labels are scoped, bound to a particular observation and disambiguate identical text", () => {
  const a = hit(py4, d1),
    b = hit(py5, d1);
  for (const text of [
    "URL: " + py4 + "\n" + d1 + "\nURL: " + py5 + "\n" + d1,
    JSON.stringify([
      { url: py4, text: d1 },
      { url: py5, text: d1 },
    ]),
  ]) {
    const renderAs = (scope: string) => render(text, [a, b], 0, scope, new Set());
    const r = renderAs("one");
    assert.deepEqual(
      r.rows.map((r) => r.url),
      [py4, py5],
    );
    assert.equal(r.clean, text);
    assert.equal(r.overhead, 20);
    assert.notEqual(r.rows[0].id, r.rows[1].id);
    assert.notEqual(r.rows[1].id, renderAs("two").rows[1].id);
    assert.notEqual(
      r.rows[0].id,
      render(text, [{ ...a, hash: digest("version2") }, b], 0, "one", new Set()).rows[0].id,
    );
  }
  assert.equal(render(py4 + "\n" + d1, [], 0, "trial", new Set()).rows.length, 0);
  assert.equal(
    render(py4 + "\n" + d1, [{ ...a, reply: "URL: " + py4 }], 0, "trial", new Set()).rows.length,
    0,
  );
  assert.equal(render(py4 + "\n" + d1, [b], 0, "trial", new Set()).rows.length, 0);
});
test("labels pay the real byte cap and never point beyond a truncated result", () => {
  const a = hit(py4, body);
  const v = visible(py4 + "\n" + d1 + "\n" + "🌎".repeat(5000) + "\n" + fix, maxDisplay);
  const r = render(v, [a], 0, "one", new Set());
  assert.ok(
    bytes(r.text) <= maxDisplay && r.lostBytes > 0 && r.text.includes("[output truncated by host]"),
  );
  assert.deepEqual(
    r.rows.map((r) => r.quote),
    [d1],
  );
  assert.ok(!r.text.includes("�"));
  const late = d1 + " ".repeat(maxDisplay - bytes(d1 + py4)) + py4;
  assert.equal(render(late, [a], 0, "a", new Set()).rows.length, 0);
});
test("separate a displaced target passage from ordinary truncation and late arrivals", () => {
  const job = plan("clear", 1, "abc").find((j) => j.task === "repair" && j.mode === "point")!;
  const a = hit(py4, body);
  const first = py4 + "\n" + d1 + "\n";
  const native = first + " ".repeat(maxDisplay - bytes(first + fix)) + fix;
  const view = { ...render(native, [a], 0, "one", new Set()), hits: [a], error: false };
  assert.ok(view.lostBytes > 0 && !view.clean.includes(fix));
  const packet: Packet = {
    status: "complete",
    reason: "",
    stages: [
      { end: 0, answer: "{}", claims: { shipped: {} } },
      { end: 1, answer: "{}", claims: { fixed_in: {}, fixed_on: {} } },
    ],
  };
  assert.deepEqual(displaced(job, [native], [view], packet), [{ name: "fixed_in", at: 0 }]);
  assert.deepEqual(displaced(job, [view.clean], [view], packet), []);
  packet.stages[1].end = 0;
  assert.deepEqual(displaced(job, [native], [view], packet), []);
});
test("extended archive access is restricted to the new experiment and approved origins", () => {
  const ok = { urls: [urls.after], text: true };
  assert.equal(price("/contents", ok), 0);
  assert.equal(price("/contents", ok, archivePages), 1_000_000);
  for (const s of [
    "http://www.bls.gov/news.release/archives/x",
    "https://www.bls.gov.evil.example/news.release/archives/x",
    "https://www.bls.gov/other",
    "https://example.org@www.bls.gov/news.release/archives/x",
  ]) {
    assert.equal(page(s), "");
    assert.equal(price("/contents", { ...ok, urls: [s] }, archivePages), 0);
  }
});
test("an explicit evidence limit is necessary to substantiate the unknown, independent of a correct calculation", () => {
  const job = plan("small", 1, "x").find((j) => j.task === "gap" && j.mode === "plain")!;
  const facts = jobCase("gap");
  const rows = [facts.opening, facts.followup].map((brief, i) => {
    const claims: Record<string, Evidence> = {},
      data: Record<string, unknown> = {};
    for (const [name, rule] of Object.entries(brief.facts)) {
      const quote =
        name === "october"
          ? "Household survey data for October 2025 were not collected"
          : "The unemployment rate, at " + rule.value + " percent";
      data[name] = { value: rule.value, url: rule.url, quote };
      const w = {
        exchange: i,
        hit: 0,
        hash: digest(quote),
        url: rule.url,
        quote: normalize(quote),
        via: true,
        display: i,
      };
      claims[name] = { copied: w, required: w };
    }
    if (i) data.decision = "0.2";
    return { end: i + 1, claims, answer: JSON.stringify(data) };
  });
  const packet = { status: "complete" as const, reason: "", stages: rows };
  assert.ok(grade(job, "gap", packet).pass);
  delete rows[1].claims.october.copied;
  const g = grade(job, "gap", packet);
  assert.ok(g.decision && g.semantic && !g.pass);
});
const mock: Reply = {
  status: "completed",
  model: current,
  usage: { input: 200, cached: 0, output: 20 },
  text: "",
  calls: [],
  responseHash: digest("mock"),
};
test("both paths from real tools to final grade, receipts, private exports and compact replay", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "passages-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  for (const channel of ["api", "mcp"] as const) {
    for (const mode of modes) {
      const job = plan("smoke", 1, "test").find(
        (j) => j.task === "repair" && j.channel === channel && j.mode === mode,
      )!;
      const label = "test-" + job.id;
      const budget = new Budget(dir, label, job.cap);
      const g = new Gateway(
        async (_p, b) => {
          const url = (b.urls as string[])[0];
          return {
            status: 200,
            response: {
              results: [{ url, title: "Test", text: url === py4 ? body : d2 }],
              costDollars: { total: 0.001 },
            },
          };
        },
        budget,
        archivePages,
      );
      const call = (id: string, url: string) => ({
        ...mock,
        calls: [
          {
            id,
            name: channel === "api" ? "execute_js" : "web_fetch_exa",
            args: JSON.stringify(
              channel === "api"
                ? {
                    code:
                      'return post("/contents",' +
                      JSON.stringify({ urls: [url], text: true }) +
                      ").results",
                  }
                : { urls: [url] },
            ),
          },
        ],
      });
      let step = 0;
      const infer: Infer = async (req) => {
        budget.reserve("openai", inferenceCost(current, mock.usage))(inferenceCost(current, mock.usage));
        const visible = req.input.flatMap((i) => ("output" in i ? [i.output] : [])).join("\n");
        if (step < 2) assert.ok(!JSON.stringify(req.input).includes("elapsed calendar"));
        const claim = (value: string, url: string, quote: string) => {
          const pos = visible.indexOf(quote);
          assert.ok(pos >= 0);
          const marker = visible.slice(0, pos).match(/\[(p[0-9a-f]{6})\] $/);
          assert.equal(!!marker, mode !== "plain");
          return mode === "point" ? { value, ref: marker![1] } : { value, url, quote };
        };
        switch (step++) {
          case 0:
            return call("first", py4);
          case 1:
            return { ...mock, text: JSON.stringify({ shipped: claim("2025-06-03", py4, d1) }) };
          case 2:
            return call("second", py5);
          default:
            return {
              ...mock,
              text: JSON.stringify({
                fixed_in: claim("3.13.5", py4, fix),
                fixed_on: claim("2025-06-11", py5, d2),
                decision: "8",
              }),
            };
        }
      };
      try {
        const trial = await runWorkflow(job, label, infer, g);
        assert.equal(step, 4);
        const raw = { job, trial, started: "test", bills: budget.bills, hash: digest(trial) };
        const { entry, scored, sdk } = summarizeRaw(raw, label);
        assert.ok(scored.pass && sdk.passed);
        assert.equal(entry.charge, budget.total);
        assert.deepEqual(scored.fields[1].delivered, { value: "3.13.5", url: py4, quote: fix });
        assert.ok(verifyEntry(structuredClone(entry), job, label).verdict.pass);
        const { packet } = project(job, label, trial);
        const answer = JSON.parse(packet.stages[1].answer);
        answer.decision = "9";
        packet.stages[1].answer = JSON.stringify(answer);
        const mistaken = grade(job, label, packet);
        assert.ok(!mistaken.pass && !mistaken.decision && mistaken.fields.every((f) => f.supported));
        if (mode === "point") {
          assert.throws(() => grade(job, "other", packet), /Unverified reference/);
          const later = packet.stages[1].claims.fixed_on.selected!;
          packet.stages[0].answer = JSON.stringify({ shipped: { value: "2025-06-03", ref: later.id } });
          packet.stages[0].claims.shipped.selected = later;
          assert.throws(() => grade(job, label, packet), /Unverified reference/);
          delete packet.stages[0].claims.shipped.selected;
          assert.ok(grade(job, label, packet).issues.includes("shipped unresolved ID"));
          entry.frames[0].ids[0] = "paaaaaa";
          assert.throws(() => verifyEntry(entry, job, label), /Unissued reference/);
        } else {
          const obj = JSON.parse(packet.stages[0].answer);
          obj.shipped.url = py5;
          packet.stages[0].answer = JSON.stringify(obj);
          delete packet.stages[0].claims.shipped.copied;
          assert.ok(grade(job, label, packet).issues.includes("shipped wrong authority"));
        }
        trial.frames[0].native = "invented";
        assert.throws(() => project(job, label, trial), /delivery mismatch/);
      } finally {
        budget.close();
      }
    }
  }
});
