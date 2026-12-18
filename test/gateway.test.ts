import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Budget } from "../src/budget.ts";
import { exaServer, Gateway, price } from "../src/live/gateway.ts";

const url = "https://nodejs.org/en/blog/release/v24.11.0";
export const fake = () =>
  new Gateway(
    async (path) => ({
      status: 200,
      response: {
        results: [
          {
            title: "Sample title",
            url,
            text: "Sample passage",
            highlights: ["An example."],
            highlightScores: [0.71],
            id: url,
          },
        ],
        costDollars: { total: path === "/search" ? 0.007 : 0.001 },
        requestId: "test",
      },
    }),
    new Budget(mkdtempSync(join(tmpdir(), "exa-test-")), "fixture", 100_000_000),
  );
test("gateway prices both channels and rejects unmetered operations", async () => {
  assert.equal(price("/search", { query: "hi" }), 7_000_000);
  assert.equal(price("/search", { query: "hi", type: "lite", numResults: 10 }), 4_000_000);
  assert.equal(price("/contents", { urls: [url, url], text: true, highlights: true }), 4_000_000);
  for (const body of [
    { type: "deep" },
    { numResults: 11 },
    { contents: { summary: true } },
    { contents: { subpages: 1 } },
    { numResults: -1 },
  ])
    assert.equal(price("/search", { query: "hi", ...body }), 0);
  for (const bad of [
    "http://localhost",
    "https://nodejs.org.evil.com",
    "https://nodejs.org@host.invalid",
    "file:///etc/hosts",
  ])
    assert.equal(price("/contents", { urls: [bad], text: true }), 0);
  const g = fake();
  try {
    await g.post("/agents", {});
    for (let i = 0; i < 8; i++) await g.post("/search", { query: "x" });
    assert.equal(g.budget.total, 49_000_000);
    assert.equal(g.exchanges[8].basis, "blocked");
  } finally {
    g.budget.close();
  }
});
test("pinned Exa stdio server passes through the local gateway with exactly the declared menu", async () => {
  const g = fake(),
    server = await exaServer(g);
  try {
    const search = await server.invoke({ name: "web_search_exa", args: { query: "Example" } });
    assert.match(search.output, /An example/);
    const advanced = await server.invoke({
      name: "web_search_advanced_exa",
      args: { query: "Sample", numResults: 1, includeDomains: ["nodejs.org"], textMaxCharacters: 3000 },
    });
    assert.match(advanced.output, /Sample passage/, JSON.stringify(g.exchanges[1].body));
    const fetch = await server.invoke({ name: "web_fetch_exa", args: { urls: [url] } });
    assert.match(fetch.output, /Sample passage/);
    assert.equal(g.fatal, "");
    assert.deepEqual(
      g.exchanges.map((x) => x.path),
      ["/search", "/search", "/contents"],
    );
    assert.deepEqual(g.exchanges[0].body, {
      query: "Example",
      type: "auto",
      numResults: 10,
      contents: { highlights: true },
    });
    assert.equal(g.wire.length, 3);
    assert.equal(g.budget.total, 15_000_000);
  } finally {
    await server.close();
    g.budget.close();
  }
});
