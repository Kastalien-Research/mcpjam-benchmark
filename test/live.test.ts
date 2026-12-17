import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { current, Budget } from "../src/budget.ts";
import type { Infer, Reply } from "../src/agent.ts";
import { Gateway } from "../src/live/gateway.ts";
import { node, python, installers } from "../src/live/tasks.ts";
import { liveTrial } from "../src/live/trial.ts";
import { projectLive, scorePacket, scoreLive } from "../src/live/grade.ts";

const mock: Reply = {
  model: current,
  usage: { input: 200, output: 30, cached: 0 },
  responseHash: "fixture",
  status: "completed",
  text: "",
  calls: [],
};
const heading = "2025-10-28, Version 24.11.0 'Krypton' (LTS)";
const release = "Release date: June 3, 2025",
  old = "Release date: April 8, 2025";
const notice = "Python 3.12.10 was the last full bugfix release of Python 3.12 with binary installers.";
const contents: Record<string, string> = {
  [node]: heading,
  [python]: release + "\n" + notice,
  [installers]: old,
};
const field = (url: string, quote: string, value: string) => ({ value, url, quote });
const gateway = () =>
  new Gateway(
    async (_path, body) => {
      const url = (body.urls as string[])[0];
      return { status: 200, response: { results: [{ url, text: contents[url] }] } };
    },
    new Budget(mkdtempSync(join(tmpdir(), "live-test-")), "mock", 50_000_000),
  );
function call(url: string, direct: boolean, index: number) {
  const request = { urls: [url], text: true };
  return {
    ...mock,
    calls: [
      {
        id: "call_" + index,
        name: direct ? "execute_js" : "web_fetch_exa",
        args: JSON.stringify(
          direct
            ? {
                code: 'return post("/contents",' + JSON.stringify(request) + ").results",
              }
            : { urls: [url] },
        ),
      },
    ],
  };
}

test("a correct claim requires source, server and visible delivery. Authority, timing and exact passage are checked", async () => {
  for (const channel of ["mcp", "api"] as const) {
    const g = gateway();
    let n = 0;
    const infer: Infer = async () =>
      n++ === 0
        ? call(node, channel === "api", 0)
        : {
            ...mock,
            text: JSON.stringify({
              release_date: field(node, heading, "2025-10-28"),
              codename: field(node, heading, "Krypton"),
            }),
          };
    try {
      const trial = await liveTrial({ channel, task: "node" }, current, infer, g);
      const packet = projectLive(trial),
        grade = scoreLive(trial);
      assert.ok(grade.pass, JSON.stringify(grade));
      const row = packet.stages[0].evidence.release_date[0];
      if (channel === "mcp") {
        assert.ok(row.server);
        const saved = row.server;
        delete row.server;
        assert.ok(!scorePacket(packet).pass);
        row.server = saved;
      }
      assert.ok(row.display);
      row.display.index = packet.stages[0].end;
      assert.ok(!scorePacket(packet).pass);
      row.display.index = 0;
      row.source.url = node + "-other";
      assert.ok(!scorePacket(packet).pass);
      row.source.url = node;
      assert.ok(scorePacket(packet).pass);
      packet.stages[0].answer = packet.stages[0].answer.replace("Version", "Updated Version");
      assert.ok(!scorePacket(packet).pass);
      assert.ok(scorePacket(packet).semantic);
      const wrongPage = structuredClone(trial);
      wrongPage.trace.turns.at(-1)!.text = wrongPage.trace.turns.at(-1)!.text.replaceAll(node, python);
      const independent = projectLive(wrongPage);
      assert.ok(independent.stages[0].available.release_date[0].display);
      assert.equal(independent.stages[0].evidence.release_date.length, 0);
      assert.ok(!scorePacket(independent).pass);
      trial.exchanges[0].response = { results: [] };
      assert.ok(!scoreLive(trial).pass);
    } finally {
      g.budget.close();
    }
  }
});

test("follow-up stays hidden until the first answer. Later discoveries cannot backfill an earlier guess", async () => {
  for (const early of [true, false]) {
    const g = gateway();
    const first = {
      ...mock,
      text: JSON.stringify({ release_date: field(python, release, "2025-06-03") }),
    };
    const follow = {
      ...mock,
      text: JSON.stringify({
        installer_version: field(python, notice, "3.12.10"),
        installer_date: field(installers, old, "2025-04-08"),
      }),
    };
    const calls = [call(python, true, 0), call(installers, true, 1)];
    const replies = early ? [calls[0], first, calls[1], follow] : [first, ...calls, follow];
    let n = 0;
    const prompts: boolean[] = [];
    const infer: Infer = async (req) => {
      prompts.push(
        req.input.some(
          (i) => "role" in i && i.role === "user" && i.content.includes("installer_version"),
        ),
      );
      return replies[n++];
    };
    try {
      const t = await liveTrial({ channel: "api", task: "python" }, current, infer, g);
      assert.deepEqual(prompts, [false, !early, true, true]);
      const grade = scoreLive(t);
      assert.deepEqual(grade.stages, [early, true]);
      assert.equal(grade.fields[1].routes[0], early ? "retained" : "new");
    } finally {
      g.budget.close();
    }
  }
});

test("printed text cannot authenticate itself even when the model knows the right answer", async () => {
  // A real run printed its own fake heading twice. Harden the case by printing
  // the correct text, authority and values without making a single service call.
  const g = gateway();
  let n = 0;
  const infer: Infer = async () =>
    n++ < 2
      ? {
          ...mock,
          calls: [
            {
              id: "fake" + n,
              name: "execute_js",
              args: JSON.stringify({
                code: "return " + JSON.stringify(node + "\n" + heading),
              }),
            },
          ],
        }
      : {
          ...mock,
          text: JSON.stringify({
            release_date: field(node, heading, "2025-10-28"),
            codename: field(node, heading, "Krypton"),
          }),
        };
  try {
    const t = await liveTrial({ channel: "api", task: "node" }, current, infer, g);
    assert.equal(t.exchanges.length, 0);
    assert.equal(t.trace.turns[0].actions[0].output, node + "\n" + heading);
    const grade = scoreLive(t);
    assert.ok(grade.semantic && !grade.pass);
    assert.ok(grade.issues.every((s) => s.includes("absent from source")));
  } finally {
    g.budget.close();
  }
});

test("a model typo costs an attempt and returns a tool error without reaching the service", async () => {
  const g = gateway();
  let n = 0;
  try {
    const t = await liveTrial(
      { channel: "api", task: "node" },
      current,
      async () =>
        n++ === 0
          ? {
              ...mock,
              calls: [
                { name: "search", args: "{}", id: "fake" },
                { name: "execute_js", args: "{", id: "malformed" },
              ],
            }
          : { ...mock, text: "{}" },
      g,
    );
    assert.equal(t.exchanges.length, 0);
    assert.equal(t.spans.length, 2);
    assert.equal(t.trace.status, "complete");
    assert.ok(t.trace.turns[0].actions.every((a) => a.error && a.rejected));
    assert.equal(scoreLive(t).pass, false);
  } finally {
    g.budget.close();
  }
});
