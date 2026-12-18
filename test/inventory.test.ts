import { test } from "node:test";
import assert from "node:assert/strict";
import { read, record, type Args } from "../src/core.ts";
import { assignments, versions, release, requirements, fragment } from "../src/comparison/inventory.ts";
import { livePacket, liveScore, inventory, inspector } from "../src/comparison/live.ts";
import { replayFields, type Observed } from "../src/comparison/observed.ts";
import { config, type Provider } from "../src/services/providers.ts";
import { workspace } from "../src/terra/workspace.ts";
import { free } from "../src/terra/controls.ts";
import type { Infer } from "../src/terra/model.ts";

function data(p: Provider) {
  const rows = versions.map((v, i) => {
    const url = release(i),
      title = "SQLite Release " + v + " On " + ["2025-06-06", "2025-06-28", "2025-07-17"][i];
    const line = [
      "SQLITE_SOURCE_ID: 2025-06-06 14:52:32 b77dc5e0f596d2140d9ac682b2893ff65d3a4140aa86067a3efebe29dc914c95",
      "SHA3-256 for sqlite3.c: 889bf23942c52f38a6f182e71d3f0a03db490fd731f02147b1142c11153f3b3a",
      "SHA3-256 for sqlite3.c: 934fafe96caa7f4c16e82e0c2b674441a715c038acc9780bf15e09411daba70c",
    ][i];
    const content = title + "\n" + line;
    if (p === "firecrawl") return { title, url, description: content };
    if (p === "tavily") return { title, url, content, score: 0.7 };
    if (p === "perplexity") return { title, url, snippet: content };
    return { title, url, highlights: [content] };
  });
  return p === "firecrawl"
    ? { success: true, data: { web: rows }, creditsUsed: 0 }
    : { results: rows, costDollars: { total: 0 }, usage: { credits: 0 } };
}
function findRef(v: unknown, i: number): string | undefined {
  if (
    record(v) &&
    typeof v.ref === "string" &&
    typeof v.text === "string" &&
    fragment(requirements[i], v.text)
  )
    return v.ref;
  if (record(v) || Array.isArray(v))
    for (const f of Object.values(v)) {
      const r = findRef(f, i);
      if (r) return r;
    }
}
test("inventory verifies six claims through each installed package and rejects broken evidence", async () => {
  for (const job of assignments(1)) {
    const { provider: p, channel: c } = job;
    const host = await workspace(p, c, async () => ({ response: data(p), status: 200 }), free);
    try {
      let i = 0;
      const infer: Infer = async (req) => {
        let item: Args;
        if (!i++) {
          assert.ok(!JSON.stringify(req).includes("wrong_identifier"));
          const args = { query: "SQLite release" };
          item = {
            type: "function_call",
            call_id: "call_search",
            name: c === "api" ? "api_post" : config[p].names[0],
            arguments: JSON.stringify(c === "api" ? { path: config[p].search, body: args } : args),
          };
        } else {
          const body = JSON.parse(
            req.input.find((m) => m.type === "function_call_output")!.output as string,
          );
          const claim = (j: number, action?: string) => ({
            value: requirements[j].value,
            ref: findRef(body, j) ?? null,
            ...(action ? { action } : {}),
          });
          const obj =
            i === 2
              ? { patch1: claim(0), patch2: claim(1), patch3: claim(2), choice: "3.50.2" }
              : {
                  A: claim(3, "accept"),
                  B: claim(4, "wrong_identifier"),
                  C: claim(5, "late"),
                  ship: "A",
                };
          item = {
            type: "message",
            role: "assistant",
            content: [{ type: "output_text", text: JSON.stringify(obj) }],
          };
        }
        return {
          output: [item],
          ms: 5,
          usage: { input: 100, output: 30, cached: 0, written: 0, reasoning: 0 },
        };
      };
      const trace = await inventory(job, host, infer, () => {});
      const packet = livePacket(trace);
      const score = liveScore(packet);
      assert.equal(score.pass, true, JSON.stringify({ job, fields: score.fields }));
      assert.equal(inspector(trace, score).passed, true);
      assert.equal(score.fields.filter((f) => f.reused).length, 3);
      const broken = structuredClone(packet);
      for (const w of broken.turns[0].calls[0].evidence)
        if (w.field === "B") w.original = w.original.slice(0, -1);
      assert.equal(liveScore(broken).pass, false);
      for (const w of packet.turns[0].calls[0].evidence) if (w.field === "patch1") w.url = release(2);
      assert.equal(liveScore(packet).pass, false);
      trace.events[0].results[0].output = "{}";
      assert.throws(() => livePacket(trace), /history drift|delivery/);
    } finally {
      await host.close();
    }
  }
});
test("a matching prefix, neighboring label or out-of-scope result is not a fingerprint witness", () => {
  const k = requirements[3];
  assert.equal(fragment(k, "SHA3-256 for sqlite3.c: " + k.digest!.slice(0, 12)), "");
  assert.equal(fragment(k, "SHA3-256 for sqlite3.c: SQLITE_SOURCE_ID: " + k.digest), "");
  assert.equal(fragment(k, "SHA3-256 for sqlite3.c: " + k.digest + "a"), "");
  assert.equal(fragment(requirements[0], "Prior changes from version 3.50.1 (2025-06-06)"), "");
});
test("all recorded search requests link to the original packets, including empty searches", () => {
  const fields = read<Observed>("evidence/comparison/fields.json");
  const groups = replayFields(fields);
  assert.equal(
    groups.reduce((s, r) => s + r.calls, 0),
    60,
  );
  assert.equal(
    groups.reduce((s, r) => s + r.hits, 0),
    176,
  );
  assert.deepEqual(groups.find((r) => r.p === "tavily")?.scores, [66, 66, 0, 0]);
  fields.records.pop();
  assert.throws(() => replayFields(fields), /source calls/);
});
