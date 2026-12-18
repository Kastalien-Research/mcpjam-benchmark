import {
  actions,
  audit,
  instructions,
  runAgent,
  visible,
  type Infer,
  type Trace,
  type Opening,
} from "../agent.ts";
import { digest, elapsed, ensure, now, record, type Tools } from "../core.ts";
import type { Model } from "../budget.ts";
import type { Counter } from "../counting.ts";
import { exaServer, exaTools, Gateway, type Exchange, type Wire, type Meter } from "./gateway.ts";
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
  const { trace, spans, wire, exchanges, startupMs } = await searchSession(
    cond,
    model,
    infer,
    gateway,
    settings(cond),
  );
  return { kind: "live", cond, trace, spans, wire, exchanges, startupMs };
}

export type Workspace = {
  notes: string;
  names: string[];
  start: (meter: Meter) => Promise<Tools>;
};
type Route = Pick<LiveCondition, "channel" | "guide"> & { workspace?: Workspace };
export type Session = Omit<LiveTrial, "kind" | "cond">;
export type Present = (native: string, error: boolean, span: Span) => string;
// Keep both studies on the same host. The optional display treatment never
// changes the server's reply or the workspace's cached data.
export async function searchSession(
  cond: Route,
  model: Model,
  infer: Infer,
  gateway: Meter,
  setup: Pick<Trace, "instructions" | "input" | "followup" | "maxBytes">,
  present?: Present,
  count?: Counter,
  opening?: Opening,
): Promise<Session> {
  const start = now();
  const spans: Span[] = [];
  const direct = cond.channel === "api";
  let restoring = !!opening;
  ensure(!restoring || !direct, "Cannot restore API dispatch");
  const guarded: Meter = opening
    ? {
        ...gateway,
        post: async (path, body) => {
          ensure(!restoring, "Replayed validation reached service");
          return gateway.post(path, body);
        },
      }
    : gateway;
  const server = direct ? undefined : await (cond.workspace?.start ?? exaServer)(guarded);
  try {
    const js = await sandbox(direct ? (path, body) => gateway.post(path, body) : undefined);
    const tools: Tools = {
      list: [...(server?.list ?? []), compute(direct, cond.guide, cond.workspace?.notes)],
      close: async () => js.close(),
      invoke: async (call) => {
        const e = gateway.exchanges.length,
          w = gateway.wire.length;
        const result =
          server && call.name !== "execute_js"
            ? await server.invoke(call)
            : await js.run(call.args.code);
        if (restoring) {
          const reply = gateway.wire[0]?.reply;
          ensure(
            result.error &&
              gateway.wire.length === 1 &&
              gateway.exchanges.length === 0 &&
              record(reply) &&
              reply.protocolError === -32602,
            "Parameter rejection did not reproduce",
          );
          restoring = false;
        }
        if (server && call.name !== "execute_js" && !js.remember(result.output))
          throw new Error("Cache unavailable");
        spans.push({ exchanges: [e, gateway.exchanges.length], wire: [w, gateway.wire.length] });
        if (gateway.fatal) throw new Error(gateway.fatal);
        return present
          ? {
              ...result,
              output: present(visible(result.output, setup.maxBytes), result.error, spans.at(-1)!),
            }
          : result;
      },
    };
    const startupMs = elapsed(start);
    try {
      const trace = await runAgent({ model, tools: tools.list, ...setup }, tools, infer, count, opening);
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
  auditSession(t, t.cond, settings(t.cond));
}
export function auditSession(
  t: Session,
  cond: Route,
  setup: Pick<Trace, "instructions" | "input" | "followup" | "maxBytes">,
  native?: string[],
) {
  const { trace, wire, exchanges, spans } = t;
  ensure(trace.status !== "invalid", "Invalid setup");
  const { instructions, input, followup, maxBytes } = setup;
  ensure(
    trace.instructions === instructions &&
      digest(trace.input) === digest(input) &&
      trace.followup === followup &&
      trace.maxBytes === maxBytes,
    "Wrong live setup",
  );
  const direct = cond.channel === "api";
  ensure(
    (direct || !cond.guide) &&
      digest(trace.tools.at(-1)) === digest(compute(direct, cond.guide, cond.workspace?.notes)),
    "Wrong sandbox",
  );
  ensure(
    digest(
      trace.tools
        .slice(0, -1)
        .map((t) => t.name)
        .sort(),
    ) === digest(direct ? [] : [...(cond.workspace?.names ?? exaTools)].sort()),
    "Wrong tool set",
  );
  audit(trace);
  const calls = actions(trace);
  if (native) ensure(native.length === calls.length, "Unmatched native output");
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
      if (record(reply) && Object.hasOwn(reply, "protocolError"))
        ensure(
          reply.protocolError === -32602 && reply.isError === true && e === span.exchanges[1] && a.error,
          "Invalid parameter response",
        );
      ensure(
        !direct &&
          record(reply) &&
          Array.isArray(reply.content) &&
          digest(wire[w].call) === digest({ name: a.name, args: a.args }),
        "MCP call mismatch",
      );
      ensure(
        (native ? native[i] : a.output) ===
          visible(reply.content.map((r) => r.text).join("\n"), maxBytes) &&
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
