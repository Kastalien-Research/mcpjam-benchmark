import { isDeepStrictEqual as same } from "node:util";
import {
  elapsed,
  ensure,
  now,
  record,
  tool,
  stringParam,
  type Args,
  type Tools,
  type Tool,
} from "../core.ts";
import { type Budget } from "../budget.ts";
import { sandbox } from "../live/sandbox.ts";
import type { Backend } from "../live/gateway.ts";
import { config, type Provider } from "../services/providers.ts";
import { SearchMeter } from "../services/meter.ts";
import { decode, type Channel } from "./protocol.ts";
import type { Action } from "./judge.ts";

export type Invocation = { call_id: string; name: string; arguments: string };
type Lane = { gateway: SearchMeter; server?: Tools };

function api(p: Provider) {
  const { notes, search, read } = config[p];
  const guide = notes
    .replace("up to 3 URLs", "URLs")
    .replace("1-10", "1-100")
    .replace("1–10", p === "firecrawl" ? "1–100" : "1–20")
    .replace(
      'search_depth ("basic" or "advanced")',
      'search_depth ("basic", "fast", "ultra-fast" or "advanced")',
    )
    .replace("no scrapeOptions", "optional scrapeOptions with markdown")
    .replace(
      "Return the URL together with the supporting passage so both are visible.",
      "The host attaches evidence references.",
    )
    .replace(
      "Return the URL and relevant source passage together to make them visible for citations.",
      "The host attaches evidence references.",
    );
  return tool("api_post", "POST raw JSON to the service. Pass the request object as body. " + guide, {
    path: { type: "string", enum: [search, read] },
    body: { type: "object", additionalProperties: true },
  });
}

export function runtimePolicy(p: Provider) {
  return (
    "Use only ordinary search and page reads for " +
    p +
    ". Use the documented public web. The read-only gateway allows direct reads of official SQLite release logs, Python download releases, Node.js English release blogs and BLS archived releases. No external tools, generated answers, actions, crawling, summaries or paid enrichment. Use Markdown for Firecrawl. Searches may return other sites. The host attaches evidence references to source passages."
  );
}

// A parallel group gets independent HTTP/MCP lanes. Keep a lane alive for the
// full session and join in request order, including when completion order differs.
// JS shares state and always runs in order; it cannot sign its own output.
export async function workspace(
  p: Provider,
  channel: Channel,
  backend: Backend,
  budget: Pick<Budget, "reserve">,
) {
  const direct = channel === "api";
  const meter = () => new SearchMeter(p, backend, budget, true);
  const jsMeter = meter();
  const js = await sandbox(direct ? jsMeter.post.bind(jsMeter) : undefined, true);
  const lanes: Promise<Lane>[] = [];
  const lane = (i: number) =>
    (lanes[i] ??= (async () => {
      const gateway = meter();
      const server = direct ? undefined : await config[p].start(gateway);
      return { gateway, server };
    })());
  const close = async () => {
    js.close();
    const opened = await Promise.allSettled(lanes);
    await Promise.all(
      opened.flatMap((r) =>
        r.status === "fulfilled" && r.value.server ? [r.value.server.close()] : [],
      ),
    );
  };
  let first: Lane;
  try {
    first = await lane(0);
  } catch (error) {
    await close();
    throw error;
  }
  const list: Tool[] = [
    ...(first.server?.list ?? [api(p)]),
    tool(
      "execute_js",
      "Run synchronous JS in a persistent isolated workspace. Return a string or object. state and responses persist. No arbitrary network or filesystem. " +
        (direct
          ? "responses holds raw service objects. post(path,body) also calls the API and returns the raw JSON."
          : "responses holds complete native MCP replies as objects including content and structuredContent when supplied.") +
        " The host cites only service results, never program output. Use previous actions' results.",
      { code: stringParam("JavaScript function body") },
    ),
  ];
  async function run(call: Invocation, n: number): Promise<Action> {
    const start = now(),
      { name, call_id: callId } = call;
    let args: Args = {};
    const base = () => ({ callId, name, args, exchanges: [], ms: elapsed(start) });
    try {
      const object = decode(call.arguments);
      ensure(record(object) && list.some((t) => t.name === name), "Unknown tool or invalid arguments");
      args = object;
    } catch {
      return { ...base(), error: "Unknown tool or invalid JSON arguments" };
    }
    if (name === "execute_js") {
      const i = jsMeter.exchanges.length;
      const result = await js.run(args.code);
      ensure(!jsMeter.fatal, jsMeter.fatal);
      return {
        ...base(),
        computation: result.output,
        exchanges: jsMeter.exchanges.slice(i),
        ...(result.error ? { error: "Workspace error" } : {}),
      };
    }
    const { gateway, server } = await lane(n);
    const prior = gateway.exchanges.length,
      w = gateway.wire.length;
    if (!server) {
      if (typeof args.path !== "string" || !record(args.body))
        return { ...base(), error: "Expected path and JSON body" };
      const r = await gateway.post(args.path, args.body);
      ensure(!gateway.fatal, gateway.fatal);
      return {
        ...base(),
        exchanges: gateway.exchanges.slice(prior),
        ...(r.status === 200 ? {} : { error: "Service request rejected" }),
      };
    }
    const out = await server.invoke({ name, args });
    ensure(!gateway.fatal, gateway.fatal);
    const wire = gateway.wire[w];
    ensure(
      wire && gateway.wire.length === w + 1 && same(wire.call, { name, args }),
      "Unattributed MCP reply",
    );
    return {
      ...base(),
      exchanges: gateway.exchanges.slice(prior),
      reply: wire.reply,
      ...(out.error ? { error: "MCP tool error" } : {}),
    };
  }
  return {
    list,
    close,
    async invoke(calls: Invocation[]) {
      let serial = Promise.resolve();
      let parallel = 0;
      const all = await Promise.allSettled(
        calls.map((call) => {
          if (call.name !== "execute_js") return run(call, parallel++);
          const action = serial.then(() => run(call, 0));
          serial = action.then(
            () => {},
            () => {},
          );
          return action;
        }),
      );
      const results = all.map((result) => {
        if (result.status === "rejected") throw result.reason;
        return result.value;
      });
      for (const a of results) {
        if (a.reply !== undefined) ensure(js.remember(a.reply), "Cannot cache native MCP reply");
        if (a.name === "api_post")
          for (const e of a.exchanges) ensure(js.remember(e.response), "Cannot cache API reply");
      }
      return results;
    },
  };
}
