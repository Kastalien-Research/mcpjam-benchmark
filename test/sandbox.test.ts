import assert from "node:assert/strict";
import test from "node:test";
import { sandbox } from "../src/live/sandbox.ts";

test("raw API code sees metered JSON, persistent state and no host process", async () => {
  const requests: string[] = [];
  const js = await sandbox(async (path, body) => {
    requests.push(path);
    return { status: 200, response: { results: [body.query] } };
  });
  try {
    const r = await js.run(
      'state.x=post("/search",{query:"one"});return post("/search",{query:"two"}).results',
    );
    assert.deepEqual(r, { output: '["two"]', error: false });
    assert.deepEqual(requests, ["/search", "/search"]);
    assert.equal(
      (
        await js.run(
          "return [state.x.results[0],responses.length,typeof fetch,typeof process,typeof require]",
        )
      ).output,
      '["one",2,"undefined","undefined","undefined"]',
    );
    assert.ok((await js.run("throw new Error('failure')")).error);
    assert.ok((await js.run("while(true){}")).error);
  } finally {
    js.close();
  }
});
test("MCP-side code only has its own previously delivered replies", async () => {
  const js = await sandbox();
  try {
    assert.ok(js.remember("prior reply"));
    assert.equal(
      (await js.run("return [responses, typeof post,typeof sendJson, state]")).output,
      '[["prior reply"],"undefined","undefined",{}]',
    );
  } finally {
    js.close();
  }
});
