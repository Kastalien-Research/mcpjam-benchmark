import { matchingText } from "../src/passages/grade.ts";
import { checkCounts, reconstruct } from "../src/services/admission.ts";
import { sourcesFirst } from "../src/services/order.ts";
import { visible } from "../src/agent.ts";
import { windows } from "../src/services/fidelity.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Infer } from "../src/agent.ts";
import { Budget, current, inferenceCost, USD } from "../src/budget.ts";
import { digest, type Args } from "../src/core.ts";
import { summarizeRaw, verifyEntry } from "../src/passages/record.ts";
import { urls } from "../src/passages/sources.ts";
import { runWorkflow } from "../src/passages/trial.ts";
import { config, providers, type Provider } from "../src/services/providers.ts";
import { authorize, maxRequest, SearchMeter } from "../src/services/meter.ts";
import { design, restricted, study } from "../src/services/study.ts";

const params: Record<Provider, Args> = {
  exa: { includeDomains: ["nodejs.org"], numResults: 3 },
  firecrawl: { includeDomains: ["nodejs.org"], limit: 3 },
  tavily: { include_domains: ["nodejs.org"], max_results: 3 },
  perplexity: { search_domain_filter: ["nodejs.org"], max_results: 3 },
};

test("paired jobs alternate first path, carry equal caps, and keep changes in the second stage", () => {
  for (const s of ["pilot", "releases", "audits", "check"]) {
    const a = design("test", s, 1, "seed"),
      b = design("test", s, 2, "seed");
    assert.ok(a.cap <= 5 * USD);
    assert.equal(a.jobs.length, s === "pilot" ? 8 : 16);
    for (let i = 0; i < a.jobs.length; i += 2) {
      const [left, right] = a.jobs.slice(i);
      assert.equal(left.provider, right.provider);
      assert.equal(left.task, right.task);
      assert.notEqual(left.channel, right.channel);
      assert.equal(left.cap, right.cap);
      assert.equal(
        b.jobs.find((j) => j.task === left.task && j.provider === left.provider)?.id,
        right.id,
      );
      assert.deepEqual(study(left).questions, study(right).questions);
      assert.equal(study(left).questions[0].includes('"decision"'), false);
    }
  }
  assert.throws(() => design("../x", "pilot", 1, "seed"));
  assert.throws(() => design("x", "other", 1, "seed"));
});

test("admission denies extra products, generated answers, unsupported domains and hidden cost multipliers", () => {
  for (const p of providers) {
    const c = config[p];
    assert.ok(restricted(p, params[p]));
    assert.ok(!restricted(p, { query: "site:nodejs.org" }));
    assert.ok(authorize(p, c.search, { query: "node", ...params[p] }) <= maxRequest[p]);
    for (const [path, body] of [
      [c.search, { query: "a", numResults: 20, limit: 20, max_results: 20 }],
      [c.search, { query: "a", scrapeOptions: { formats: ["json"] } }],
      [c.search, { query: ["one", "two"] }],
      [c.read, { url: "https://example.org/", urls: ["https://example.org/"] }],
      [c.read, { url: urls.py4, urls: [urls.py4], criteria: { extra: "more" } }],
      ["/crawl", { query: "a" }],
    ] as const)
      assert.equal(authorize(p, path, body), 0);
  }
  assert.equal(authorize("tavily", "/search", { query: "x", search_depth: "advanced" }), 16_000_000);
  assert.equal(authorize("firecrawl", "/v2/scrape", { url: urls.py4, actions: [{}] }), 0);
});

const first = "2024-10-16, Version 22.10.0 (Current)";
const second = "2024-10-29, Version 22.11.0 'Jod' (LTS)";
const claim = (value: string, url: string, quote: string) => ({ value, url, quote });
function response(p: Provider, read: boolean) {
  const url = read ? urls.node11 : urls.node10,
    text = read ? second : first;
  const item = { url, title: "Node release" };
  switch (p) {
    case "firecrawl":
      return {
        success: true,
        data: read
          ? { metadata: { sourceURL: url }, markdown: text }
          : { web: [{ ...item, description: text }] },
      };
    case "perplexity":
      return {
        results: [
          read
            ? { url, status: { type: "ok", status_code: 200 }, markdown: text }
            : { ...item, snippet: text },
        ],
      };
    case "tavily":
      return {
        results: [read ? { ...item, raw_content: text } : { ...item, content: text }],
        failed_results: [],
      };
    case "exa":
      return { results: [{ ...item, text }] };
  }
}

// Each real package has to carry a domain filter and return the second page via
// its own native format. No network outside the local fixture and no API keys.
for (const p of providers)
  for (const path of ["mcp", "api"]) {
    test(
      p + " " + path + " through two submissions, sealed source proof and Inspector export",
      async () => {
        const root = mkdtempSync(join(tmpdir(), "paired-"));
        const label = "demo",
          job = design(label, "releases", 1, "seed").jobs.find(
            (j) => j.task === "runtime" && j.provider === p && j.channel === path,
          )!;
        const b = new Budget(root, label, job.cap),
          c = config[p];
        try {
          const meter = new SearchMeter(
            p,
            async (url) => ({ status: 200, response: response(p, url === c.read) }),
            b,
          );
          let n = 0;
          const infer: Infer = async () => {
            const i = n++,
              isRead = i === 2;
            const args = isRead
              ? p === "firecrawl"
                ? { url: urls.node11, formats: ["markdown"] }
                : { urls: [urls.node11], ...(p === "exa" && path === "api" ? { text: true } : {}) }
              : { query: "release", ...params[p] };
            const name = c.names.at(isRead ? -1 : p === "exa" ? 1 : 0)!;
            const usage = { input: 500, cached: 0, output: 90 };
            const cost = inferenceCost(current, usage);
            b.reserve("openai", cost)(cost);
            return {
              status: "completed",
              model: current,
              usage,
              responseHash: digest(i),
              calls:
                i % 2
                  ? []
                  : [
                      {
                        name: path === "mcp" ? name : "execute_js",
                        id: "test" + i,
                        args: JSON.stringify(
                          path === "mcp"
                            ? args
                            : {
                                code:
                                  "return post(" +
                                  JSON.stringify(isRead ? c.read : c.search) +
                                  "," +
                                  JSON.stringify(args) +
                                  ")",
                              },
                        ),
                      },
                    ],
              text:
                i === 1
                  ? JSON.stringify({ october_status: claim("Current", urls.node10, first) })
                  : i === 3
                    ? JSON.stringify({
                        status: claim("LTS", urls.node11, second),
                        codename: claim("Jod", urls.node11, second),
                        decision: "22.11.0",
                      })
                    : "",
            };
          };
          const spec = study(job);
          const trial = await runWorkflow(job, label, infer, meter, spec);
          assert.deepEqual(
            trial.exchanges.map((e) => e.status),
            [200, 200],
          );
          assert.ok(restricted(p, trial.exchanges[0].body));
          assert.equal(trial.wire.length, path === "mcp" ? 2 : 0);
          assert.ok(!JSON.stringify(trial.exchanges).includes("api_key"));
          const raw = {
            trial,
            job,
            hash: digest(trial),
            started: new Date().toISOString(),
            bills: b.bills,
          };
          const { entry, scored, sdk } = summarizeRaw(raw, label, spec);
          assert.ok(scored.pass, JSON.stringify(scored.issues));
          assert.equal(sdk.passed, true);
          assert.equal(entry.pages[0].info?.operation, "search");
          const verified = verifyEntry(entry, job, label, spec);
          assert.ok(verified.verdict.pass);
          const target = { ...verified, kind: "control" as const };
          const { proof, body } = reconstruct(target, trial.trace);
          assert.equal(proof.requestHash, trial.trace.turns.at(-1)?.requestHash);
          const last = body.input.at(-1)!;
          assert.ok("type" in last && last.type === "function_call_output");
          assert.ok(!("max_output_tokens" in body) && !("store" in body));
          const count = { ...proof, count: 500 };
          assert.equal(checkCounts([target], [count])[0].outcome, "exact");
          assert.throws(
            () => checkCounts([target], [{ ...count, requestHash: digest(false) }]),
            /Invalid token/,
          );
          assert.throws(() => checkCounts([target], []), /Incomplete count/);
          const altered = structuredClone(entry);
          altered.pages[0].info!.domainRestricted = false;
          assert.throws(() => verifyEntry(altered, job, label, spec), /verdict/);
          const later = structuredClone(entry);
          later.packet.stages[0].claims.october_status.required!.display = 1;
          assert.throws(() => verifyEntry(later, job, label, spec));
          assert.ok(spec.check(entry.pages, 0).length);
        } finally {
          b.close();
          rmSync(root, { recursive: true, force: true });
        }
      },
    );
  }

test("Markdown-equivalent text across services, with the original pilot fixed", () => {
  const old = matchingText(design("t", "pilot", 1, "a").jobs[0]);
  const v2 = matchingText(design("t", "audits", 1, "a").jobs[0]);
  assert.equal(old("_bugfix release_"), "_bugfix release_");
  assert.equal(v2("a _bugfix release_ with __installers__"), "a bugfix release with installers");
  assert.equal(v2("3_46_1 rc_a_b_c first_last"), "3_46_1 rc_a_b_c first_last");
  assert.equal(v2("unpaired _v2 text"), "unpaired _v2 text");
});

test("reply probes sample the longest eligible section at three fixed offsets", () => {
  const words = Array.from({ length: 60 }, (_, i) => String(i));
  assert.deepEqual(windows(["", words.slice(1).join(" ")]), []);
  const points = windows(["title", words.join(" "), "shorter section"]);
  assert.deepEqual(
    points.map((p) => p.index),
    [1, 1, 1],
  );
  assert.deepEqual(
    points.map((p) => p.fragment),
    [0, 24, 48].map((i) => words.slice(i, i + 12).join(" ")),
  );
});

test("Firecrawl default highlights and the corrected pair remain inside the fixed search limit", () => {
  const args = {
    query: "release",
    highlights: true,
    limit: 5,
    includeDomains: ["nodejs.org"],
    sources: ["web", "alexandria"],
    domainTools: true,
    toolDetail: "compact",
    origin: "mcp-mcpjam-benchmark@3.43.0",
  };
  assert.equal(authorize("firecrawl", "/v2/search", args), 10_000_000);
  assert.equal(authorize("firecrawl", "/v2/search", { ...args, highlights: false }), 10_000_000);
  for (const category of ["developer", "gov", "research", "pdf"]) {
    assert.equal(authorize("firecrawl", "/v2/search", { ...args, categories: [category] }), 10_000_000);
  }
  for (const added of [{ lane: "ultra" }, { categories: ["unknown"] }, { enterprise: ["zdr"] }]) {
    assert.equal(authorize("firecrawl", "/v2/search", { ...args, ...added }), 0);
  }
  assert.equal(authorize("firecrawl", "/v2/search", { ...args, scrapeOptions: {} }), 0);
  const repeat = design("again", "filter", 1, "seed");
  assert.deepEqual(
    repeat.jobs,
    design("first", "releases", 1, "seed").jobs.filter(
      (j) => j.provider === "firecrawl" && j.task === "runtime",
    ),
  );
});

test("a tool output at admission stop was prepared, not delivered", async () => {
  const { replayArchive } = await import("../src/passages/archive.ts");
  const { deliverySummary } = await import("../src/passages/delivery.ts");
  const all = replayArchive("evidence/passages");
  const main = new Set(
    all.batches
      .filter((b) => ["first", "second"].includes(b.manifest.design.suite))
      .map((b) => b.manifest.design.label),
  );
  const r = deliverySummary(all.rows.filter((x) => main.has(x.label)));
  assert.deepEqual([r.attempts, r.allPrepared, r.allReceived, r.passes], [144, 142, 132, 71]);
  assert.deepEqual([r.fields, r.prepared, r.received], [432, 429, 413]);
});

test("moving a URL ahead of a long page restores its position under the same display cap", () => {
  const url = urls.after;
  const data = {
    results: [
      { markdown: "November 4.6 percent " + "x".repeat(12500), url, metadata: { name: "item" } },
      { url: urls.before },
    ],
  };
  const original = JSON.stringify(data);
  const moved = sourcesFirst(data);
  assert.equal(original.length, moved.length);
  assert.deepEqual(JSON.parse(moved), data);
  assert.ok(!visible(original, 12288).includes(url));
  assert.ok(visible(moved, 12288).includes(url));
  assert.ok(visible(moved, 12288).includes("November 4.6 percent"));
});
