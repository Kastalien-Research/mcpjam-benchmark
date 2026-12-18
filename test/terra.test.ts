import { test } from "node:test";
import assert from "node:assert/strict";
import { digest, type Args } from "../src/core.ts";
import { fresh, freshNames } from "../src/passages/fresh.ts";
import { providers } from "../src/services/providers.ts";
import { nativePrice, SearchMeter } from "../src/services/meter.ts";
import { control, fixture, free } from "../src/terra/controls.ts";
import { content, project, textRecords } from "../src/terra/evidence.ts";
import { grade, markers, present, support, type Action, type Receipt } from "../src/terra/judge.ts";
import { cost, request, reservation, unpack, usage } from "../src/terra/model.ts";
import { brief, decode, format, native, parseAnswer, question } from "../src/terra/protocol.ts";
import { audit, run } from "../src/terra/session.ts";
import { schedule } from "../src/terra/cli.ts";
import { workspace } from "../src/terra/workspace.ts";
import { inspect } from "../src/terra/inspector.ts";
import { compact, pairedResponses, verifyPacket } from "../src/terra/archive.ts";
import { compareDelivery, coverage } from "../src/terra/preservation.ts";
import { authority } from "../src/terra/bls.ts";

for (const p of providers)
  for (const channel of ["api", "mcp"] as const) {
    test(
      p + " " + channel + " delivers long sources, parallel calls, two submissions and Inspector",
      async () => {
        const { trace, report } = await control(p, channel);
        assert.equal(report.verdict.pass, true);
        assert.equal(report.serviceNanoUSD, 0);
        assert.equal(trace.turns[2].actions.length, 2);
        assert.deepEqual(audit(JSON.parse(JSON.stringify(trace))), report);
        const result = inspect(trace);
        assert.equal(result.passed, true);
        assert.ok(!JSON.stringify(result).includes("encrypted_content"));
        const next = structuredClone(trace);
        next.turns[0].actions[0].exchanges[0].response = {};
        if (channel === "mcp") assert.equal(audit(next).verdict.pass, false);
        else assert.throws(() => audit(next), /delivery/);
        const changed = structuredClone(trace);
        changed.turns[0].reply.output[0].encrypted_content = "edited";
        assert.throws(() => audit(changed), /model input/);
        trace.turns.pop();
        assert.throws(() => audit(trace), /Incomplete/);
      },
    );
  }
test("strict, stage-local JSON contract rejects wrong, duplicate and escaped duplicate keys", () => {
  const claim = { value: "2025-02-18", ref: "abc" };
  const s = JSON.stringify(claim);
  const answer = JSON.stringify({ date_b: claim });
  assert.deepEqual(parseAnswer("sqlite49", 0, answer), { claims: { date_b: claim } });
  for (const bad of [
    answer + "x",
    '{"date_b":' + s + ',"date_b":' + s + "}",
    '{"date_b":' + s + ',"dat\\u0065_b":' + s + "}",
    JSON.stringify({ date_b: { ...claim, quote: "x" } }),
    JSON.stringify({ date_b: claim, decision: "x" }),
    JSON.stringify({ date_b: { value: 1, ref: null } }),
  ])
    assert.throws(() => parseAnswer("sqlite49", 0, bad));
  assert.deepEqual(decode(JSON.stringify({ x: '{"q":": \\""}' })), { x: '{"q":": \\""}' });
  assert.equal(format("prices", 1).strict, true);
  assert.ok(!question("sqlite49", 0).includes("2025-02-17"));
  assert.ok(!JSON.stringify(format("sqlite49", 1)).includes("3.49.0"));
  assert.throws(() => unpack([{ type: "message", role: "assistant", content: [{ type: "refusal" }] }]));
});
test("native request, cache accounting, reasoning-inclusive output, long context threshold", () => {
  const q = request("exa", "sqlite49", 0, [], []);
  assert.equal(q.model, "gpt-6.1-terra");
  assert.equal(q.max_output_tokens, 128000);
  assert.equal(q.max_output_tokens + native.input, native.context);
  assert.equal(q.reasoning.effort, "medium");
  assert.equal(q.parallel_tool_calls, true);
  assert.equal(q.truncation, "disabled");
  assert.equal(q.store, false);
  assert.deepEqual(q.include, ["reasoning.encrypted_content"]);
  const example = usage({
    input_tokens: 272000,
    output_tokens: 35000,
    input_tokens_details: { cached_tokens: 4000, cache_write_tokens: 8000 },
    output_tokens_details: { reasoning_tokens: 5000 },
  });
  assert.equal(cost(example), 445_200_000);
  assert.equal(cost({ ...example, input: 272001 }), 802_902_000);
  assert.equal(reservation, 3_265_000_000);
  assert.throws(() => cost({ ...example, input: 922001 }));
  assert.throws(() => cost({ ...example, output: 128001 }));
  assert.throws(() => cost({ ...example, cached: 272000 }));
});
test("native structured content keeps distinct metadata and literal backslashes, without doubling identical fields", () => {
  const value = {
    markdown: "\\n𝄞\n\n",
    metadata: { sourceURL: "https://www.sqlite.org/releaselog/3_49_1.html" },
  };
  const block = (v: unknown) => [{ type: "text", text: JSON.stringify(v) }];
  assert.deepEqual(content({ structuredContent: value, content: block(value) }), {
    representation: "structured",
    value,
  });
  assert.deepEqual(content({ structuredContent: value, content: block({ ...value, credits: 4 }) }), {
    representation: "structured+extras",
    value,
    extra: { credits: 4 },
  });
  assert.deepEqual(content({ structuredContent: value, content: block({ other: 45 }) }), {
    representation: "both",
    value,
    extra: [{ other: 45 }],
  });
  assert.deepEqual(content({ content: block(value) }), { representation: "content", value: [value] });
  const s = "prefix\n\n" + "a".repeat(65537) + "\n\n" + value.markdown;
  const { cards } = project("firecrawl", "foo", {
    source: { kind: "api", result: { data: { ...value, markdown: s } } },
  });
  assert.equal(cards.map((a) => a.text).join(""), s);
  assert.equal(cards.at(-1)!.offset, s.lastIndexOf(value.markdown));
  assert.equal(support("python39", "shipped", "Release date:\\nSept. 6, 2022"), undefined);
  assert.equal(
    support("python39", "shipped", "**Release date:**\nSept. 6, 2022"),
    "Release date: Sept. 6, 2022",
  );
});
test("text-only tool headers stay with their own documents and preserve all bytes", () => {
  for (const [p, header] of [
    ["tavily", "Title: Second\nID: 12\n"],
    ["exa", "# Second\n"],
    ["perplexity", "2. **Second**\n  "],
  ] as const) {
    const text =
      "URL: https://example.com/1\nBody\n\n" + header + "URL: https://example.com/2\nContent\n";
    const rows = textRecords(p, text);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].text.includes("Second"), false);
    assert.equal(rows.map((r) => r.text).join(""), text);
  }
});
test("all reviewed tasks require a real, timely, same-page witness including explicit noncollection", () => {
  for (const task of freshNames) {
    const delivered: Receipt[][] = [];
    const answers = ([0, 1] as const).map((stage) => {
      const fields: Args = {};
      for (const [key, rule] of Object.entries(brief(task, stage).facts)) {
        const item = { url: rule.url, text: markers(task, key)[0] };
        const a: Action = {
          name: "api_post",
          callId: key,
          args: {},
          ms: 0,
          exchanges: [
            {
              status: 200,
              path: "/search",
              body: {},
              response: { results: [item] },
              cost: 0,
              basis: "reported",
              ms: 0,
            },
          ],
        };
        const seen = present("exa", "api", task, a).receipts;
        delivered.push(seen);
        fields[key] = { value: rule.value, ref: seen[0].ref };
      }
      if (stage) fields.decision = fresh[task].decision;
      return { answer: JSON.stringify(fields), end: delivered.length };
    });
    const g = grade("exa", task, delivered, answers);
    assert.equal(g.pass, true, task);
    assert.equal(g.derived, g.expected, task);
    assert.equal(grade("exa", task, delivered, [{ ...answers[0], end: 0 }, answers[1]]).pass, false);
    for (const row of delivered) {
      const saved = row[0];
      for (const change of [
        { url: "https://example.org/" },
        { text: "unrelated" },
        { ref: "made-up" },
        {
          upstream: [
            { url: "https://example.org/", text: saved.text },
            { url: saved.url, text: "unrelated" },
          ],
        },
      ]) {
        row[0] = { ...saved, ...change };
        assert.equal(grade("exa", task, delivered, answers).pass, false);
      }
      row[0] = saved;
    }
    const changed = {
      ...answers[1],
      answer: JSON.stringify({ ...JSON.parse(answers[1].answer), decision: "different" }),
    };
    const result = grade("exa", task, delivered, [answers[0], changed]);
    assert.equal(result.pass, false);
    assert.equal(result.verified, true);
  }
});
test("host cannot restore an omitted URL or issue references for agent-authored code or failed results", () => {
  const item = {
    url: "https://www.sqlite.org/releaselog/3_49_1.html",
    text: "SQLite Release 3.49.1 On 2025-02-18",
  };
  const a: Action = {
    name: "web_fetch_exa",
    callId: "42",
    args: {},
    ms: 0,
    exchanges: [
      {
        status: 200,
        path: "/contents",
        body: {},
        response: { results: [item] },
        cost: 0,
        basis: "reported",
        ms: 0,
      },
    ],
    reply: { content: [{ type: "text", text: item.text }] },
  };
  const v = present("exa", "mcp", "test", a);
  assert.equal(v.receipts.length, 0);
  assert.equal(v.body.includes(item.url), false);
  assert.equal(
    present("exa", "api", "test", {
      ...a,
      name: "execute_js",
      exchanges: [],
      computation: JSON.stringify(item),
      reply: undefined,
    }).receipts.length,
    0,
  );
  assert.equal(
    present("exa", "mcp", "test", {
      ...a,
      reply: { isError: true, content: [{ type: "text", text: JSON.stringify(item) }] },
    }).receipts.length,
    0,
  );
});
test("new request accounting allows former valid blocked options but still rejects unpriced actions", async () => {
  assert.ok(nativePrice("tavily", "/search", { query: "a", search_depth: "fast", max_results: 20 }));
  assert.ok(
    nativePrice("firecrawl", "/v2/search", { query: "a", scrapeOptions: { formats: ["markdown"] } }),
  );
  assert.equal(
    nativePrice("firecrawl", "/v2/search", { query: "a", scrapeOptions: { actions: [{}] } }),
    0,
  );
  assert.equal(nativePrice("firecrawl", "/v2/scrape", { url: "https://example.org" }), 0);
  const meter = new SearchMeter("exa", fixture("exa"), free, true);
  for (let i = 0; i < 10; i++)
    assert.equal((await meter.post("/search", { query: "sample" })).status, 200);
});
test("no cumulative token, turn, action or retrieval stop, with serial JS state and full usage replay", async () => {
  const host = await workspace("exa", "api", fixture("exa"), free);
  try {
    let n = 0;
    const { report } = await run(
      { session: "wide", task: "sqlite49", provider: "exa", channel: "api", mode: "fixture" },
      host,
      async (req) => {
        const i = n++;
        const output: Args[] = [];
        if (i < 25) {
          output.push({
            type: "function_call",
            name: "execute_js",
            arguments: JSON.stringify({ code: "state.i=(state.i??0)+1; return state.i" }),
            call_id: "js" + i,
          });
          if (i === 0)
            output.push({
              type: "function_call",
              name: "execute_js",
              arguments: JSON.stringify({ code: "return state.i" }),
              call_id: "js-second",
            });
        } else {
          const abstain = { value: null, ref: null };
          const answer =
            i === 25 ? { date_b: abstain } : { date_a: abstain, date_c: abstain, decision: "unknown" };
          assert.equal(
            req.input.filter(
              (s) =>
                s.call_id === "js-second" &&
                s.type === "function_call_output" &&
                JSON.parse(String(s.output)).workspace === "1",
            ).length,
            1,
          );
          output.push({
            type: "message",
            role: "assistant",
            content: [{ type: "output_text", text: JSON.stringify(answer) }],
          });
        }
        return {
          output,
          usage: { input: 70000, cached: 0, written: 0, output: 13000, reasoning: 1000 },
          ms: 1,
        };
      },
    );
    assert.equal(report.turns, 27);
    assert.equal(report.actions, 26);
    assert.equal(report.input, 1890000);
    assert.equal(report.verdict.pass, false);
  } finally {
    await host.close();
  }
});
test("pair order reverses by round and schedule rejects duplicate or unsafe jobs", () => {
  const jobs = (round: number) =>
    schedule("t", "live", ["firecrawl"], ["sqlite49"], round).jobs.map((j) => j.channel);
  assert.equal(digest(jobs(1).reverse()), digest(jobs(2)));
  assert.throws(() => schedule("../", "live", ["exa"], ["sqlite49"], 1));
  assert.throws(() => schedule("t", "frozen", ["exa"], ["python39"], 1));
  assert.throws(() => schedule("t", "live", ["exa", "exa"], ["prices"], 1));
});

test("secondary SQLite analysis recognizes only the matching patch and date on both sides", () => {
  const key = "date_b";
  const phrase = "Changes in this specific patch release, version 3.49.1 (2025-02-18)";
  assert.equal(support("sqlite49", key, phrase), undefined);
  assert.equal(support("sqlite49", key, phrase, true), phrase);
  assert.equal(support("sqlite49", key, phrase.replace("2025-02-18", "2025-02-17"), true), undefined);
  assert.equal(support("sqlite49", key, phrase.replace("3.49.1", "3.49.2"), true), undefined);
  assert.equal(
    support("sqlite49", key, "Prior changes from version 3.49.1 (2025-02-18)", true),
    undefined,
  );
});

test("the Node title can establish its own status only in the sensitivity check and never its codename", () => {
  const title = "Node.js — Node.js 22.12.0 (LTS)";
  assert.equal(support("node22", "status", title), undefined);
  assert.ok(support("node22", "status", title, true));
  assert.equal(support("node22", "codename", title, true), undefined);
  assert.equal(support("node22", "first_status", title, true), undefined);
  assert.equal(support("node22", "status", title.replace("22.12.0", "22.10.0"), true), undefined);
});

test("alternate BLS check requires one named, ordered household table and never treats a dash as proof", () => {
  const caption = "Summary table A. Household data, seasonally adjusted [Numbers in thousands]";
  const header =
    "| Category | Dec. 2024 | Oct. 2025 | Nov. 2025 | Dec. 2025 | Change from: Nov. 2025- Dec. 2025 |";
  const row = "| Unemployment rate | 4.1 | - | 4.5 | 4.4 | -0.1 |";
  const s = [caption, header, row].join("\n");
  assert.equal(support("employment", "december", s), undefined);
  assert.equal(support("employment", "december", s, true), s);
  for (const bad of [
    header + "\n" + row,
    s.replace("Dec. 2025", "Jan. 2026"),
    s.replace("4.5 | 4.4", "4.4 | 4.5"),
    s.replace("Unemployment rate", "Adult men"),
    s.replace(row, "Summary table B.\n" + row),
  ]) {
    assert.equal(support("employment", "december", bad, true), undefined);
  }
  assert.equal(support("employment", "october", s, true), undefined);
});

test("the published format regrades the original citations, costs and call sequence without private data", async () => {
  const { trace, report } = await control("exa", "api");
  const packet = compact(trace);
  assert.deepEqual(verifyPacket(packet), report);
  assert.deepEqual(verifyPacket(packet, true).verdict.pass, true);
  assert.equal(JSON.stringify(packet).includes("encrypted_content"), false);
  assert.equal(JSON.stringify(packet).includes("Fixture navigation."), false);
  const modified = structuredClone(packet);
  modified.turns[0].calls[0].cited[0].text = "unrelated";
  assert.throws(() => verifyPacket(modified));
  const forged = structuredClone(packet);
  forged.turns[0].calls[0].cited[0].sources[0].spans[0] = "unrelated";
  assert.throws(() => verifyPacket(forged));
  const wrong = structuredClone(packet);
  wrong.turns[1].answer = JSON.stringify({ date_b: { value: "2025-02-18", ref: "guess" } });
  assert.throws(() => verifyPacket(wrong));
  const billing = structuredClone(packet);
  billing.turns[0].usage.input++;
  assert.throws(() => verifyPacket(billing));
  const missing = structuredClone(packet);
  missing.turns.splice(0, 1);
  assert.throws(() => verifyPacket(missing));
  const late = structuredClone(packet);
  late.turns.reverse();
  assert.throws(() => verifyPacket(late));
});
test("same-response diagnostic separates host-visible evidence from the underlying search hit", async () => {
  const { trace } = await control("firecrawl", "mcp");
  const packet = compact(trace);
  assert.deepEqual(
    pairedResponses(packet).fields.map((f) => [f.upstream, f.direct, f.mcp]),
    [
      [true, true, true],
      [true, true, true],
      [true, true, true],
    ],
  );
  const a = structuredClone(trace.turns[0].actions[0]);
  a.reply = { content: [{ type: "text", text: "No page body." }] };
  const comparison = compareDelivery("firecrawl", "sqlite49", "probe", a)!;
  const fields = coverage("sqlite49", [{ stage: 0, comparison }]);
  assert.deepEqual(fields[0], { key: "date_b", upstream: true, direct: true, mcp: false });
  assert.equal(coverage("sqlite49", [{ stage: 1, comparison }])[0].direct, false);
  delete packet.turns[0].calls[0].comparison;
  assert.throws(() => verifyPacket(packet), /same-response/);
});
test("alternate authority is a single verified embed, never an unrestricted query-string rewrite", () => {
  const url = "https://www.bls.gov/news.release/archives/empsit_09052025.htm";
  assert.equal(authority(url + "?embed=true", false), "");
  assert.equal(authority(url + "?embed=true", true), authority(url, false));
  for (const bad of ["?embed=false", "?embed=true&date=yesterday", "?other=1"])
    assert.equal(authority(url + bad, true), "");
});
