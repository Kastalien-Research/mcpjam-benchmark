import { actions, audit, instructions, runAgent, visible, type Infer, type Trace } from "../agent.ts";
import { digest, elapsed, ensure, now, record, type Tools } from "../core.ts";
import type { Model } from "../budget.ts";
import { exaServer, exaTools, Gateway, type Exchange, type Wire } from "./gateway.ts";
import { compute, sandbox } from "./sandbox.ts";
import { prompt, policy, tasks, type LiveCondition } from "./tasks.ts";

export type Span = { exchanges: [number, number]; wire: [number, number] };
export type LiveTrial = {
  kind: "live";
  cond: LiveCondition;
  trace: Trace;
  spans: Span[];
  wire: Wire[];
  exchanges: Exchange[];
  startupMs: number;
};

const settings = (c: LiveCondition) => {
  const [first, second] = tasks[c.task];
  return {
    instructions: instructions + "\n" + policy,
    input: [{ role: "user" as const, content: prompt(first) }],
    followup: second ? prompt(second) : undefined,
    maxBytes: 12288,
  };
};

export async function liveTrial(
  cond: LiveCondition,
  model: Model,
  infer: Infer,
  gateway: Gateway,
): Promise<LiveTrial> {
  const start = now();
  const spans: Span[] = [];
  const direct = cond.channel === "api";
  const server = direct ? undefined : await exaServer(gateway);
  try {
    const js = await sandbox(direct ? (path, body) => gateway.post(path, body) : undefined);
    const tools: Tools = {
      list: [...(server?.list ?? []), compute(direct, cond.guide)],
      close: async () => js.close(),
      invoke: async (call) => {
        const e = gateway.exchanges.length,
          w = gateway.wire.length;
        const result =
          server && call.name !== "execute_js"
            ? await server.invoke(call)
            : await js.run(call.args.code);
        if (server && call.name !== "execute_js" && !js.remember(result.output))
          throw new Error("Cache unavailable");
        spans.push({ exchanges: [e, gateway.exchanges.length], wire: [w, gateway.wire.length] });
        if (gateway.fatal) throw new Error(gateway.fatal);
        return result;
      },
    };
    const startupMs = elapsed(start);
    try {
      const trace = await runAgent({ model, tools: tools.list, ...settings(cond) }, tools, infer);
      for (const [i, a] of actions(trace).entries()) {
        if (!a.rejected) continue;
        const last = spans[i - 1];
        const e = last?.exchanges[1] ?? 0,
          w = last?.wire[1] ?? 0;
        spans.splice(i, 0, { exchanges: [e, e], wire: [w, w] });
      }
      if (gateway.fatal) {
        trace.status = "invalid";
        trace.reason = gateway.fatal;
      }
      return {
        kind: "live",
        cond,
        trace,
        spans,
        wire: gateway.wire,
        exchanges: gateway.exchanges,
        startupMs,
      };
    } finally {
      await tools.close();
    }
  } finally {
    await server?.close();
  }
}

export function auditLive(t: LiveTrial) {
  const { trace, cond, wire, exchanges, spans } = t;
  ensure(trace.status !== "invalid", "Invalid setup");
  const { instructions, input, followup, maxBytes } = settings(cond);
  ensure(
    trace.instructions === instructions &&
      digest(trace.input) === digest(input) &&
      trace.followup === followup &&
      trace.maxBytes === maxBytes,
    "Wrong live setup",
  );
  const direct = cond.channel === "api";
  ensure(
    (direct || !cond.guide) && digest(trace.tools.at(-1)) === digest(compute(direct, cond.guide)),
    "Wrong sandbox",
  );
  ensure(
    digest(
      trace.tools
        .slice(0, -1)
        .map((t) => t.name)
        .sort(),
    ) === digest(direct ? [] : [...exaTools].sort()),
    "Wrong tool set",
  );
  audit(trace);
  const calls = actions(trace);
  ensure(spans.length === calls.length, "Missing trace boundary");
  let e = 0,
    w = 0;
  for (const [i, a] of calls.entries()) {
    const span = spans[i];
    ensure(
      span.exchanges[0] === e &&
        span.wire[0] === w &&
        span.exchanges[1] >= e &&
        span.exchanges[1] <= exchanges.length,
      "Service trace mismatch",
    );
    if (a.rejected) ensure(e === span.exchanges[1], "Rejected call reached the service");
    else if (a.name === "execute_js") {
      if (!direct) ensure(e === span.exchanges[1], "Raw fallback in MCP condition");
    } else {
      const reply = wire[w]?.reply;
      ensure(
        !direct &&
          record(reply) &&
          Array.isArray(reply.content) &&
          digest(wire[w].call) === digest({ name: a.name, args: a.args }),
        "MCP call mismatch",
      );
      ensure(
        a.output === visible(reply.content.map((r) => r.text).join("\n"), maxBytes) &&
          a.error === Boolean(reply.isError),
        "MCP delivery mismatch",
      );
      w++;
    }
    ensure(w === span.wire[1], "Missing MCP boundary");
    e = span.exchanges[1];
  }
  ensure(w === wire.length && e === exchanges.length, "Unattributed service calls");
}
