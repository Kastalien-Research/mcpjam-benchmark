// Private audit only. Re-execute the exact agent programs and pinned MCP
// packages against the recorded upstream replies and model responses. No
// secrets or billable backend. Abort at the first divergent request.
import { join } from "node:path";
import { isDeepStrictEqual as same } from "node:util";
import { digest, ensure, read } from "../core.ts";
import { actions, type Infer } from "../agent.ts";
import type { Counter } from "../counting.ts";
import { runWorkflow } from "../passages/trial.ts";
import { summarizeRaw, type Raw, type Result } from "../passages/record.ts";
import { localBatch, verifyBatch } from "../passages/batch.ts";
import { experiment, paired, study } from "./study.ts";
import { config } from "./providers.ts";
import { SearchMeter } from "./meter.ts";
import { schedule } from "./schedule.ts";
import { sheet } from "../passages/metrics.ts";

// Exa appends the server's current clock to a tool error. Permit only
// that suffix to differ and restore the recorded clock before the next
// turn. No successful results, payloads or error messages are rewritten.
export function errorStamp(actual: string, saved: string) {
  const suffix =
    /^web_search_advanced_exa error \(400\): exa HTTP 400\nTimestamp: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
  return suffix.test(actual) && suffix.test(saved) && actual !== saved;
}

async function rehearse({ job, label, entry, verdict }: Result) {
  const raw = read<Raw>(join("runs", label, job.id + ".json"));
  const t = raw.trial,
    tr = t.trace,
    current = paired(job),
    spec = study(current),
    p = current.provider;
  ensure(
    job.measured && tr.admissions && raw.hash === entry.rawHash && raw.hash === digest(t),
    "Invalid recording",
  );
  const conf = config[p];
  ensure(
    read<{ version: string }>(join("node_modules", conf.packageName, "package.json")).version ===
      conf.version,
    "Unpinned package",
  );
  const used = t.exchanges.filter((x) => x.basis !== "blocked");
  let step = 0,
    response = 0,
    count = 0,
    clocks = 0;
  const meter = new SearchMeter(
    p,
    async (path, body) => {
      const r = used[response++];
      ensure(r && r.path === path && same(r.body, body), "Upstream request mismatch");
      return { status: r.status, response: structuredClone(r.response) };
    },
    {
      reserve: (_label, cap) => (actual) => ensure(actual >= 0 && actual <= cap, "Invalid reservation"),
    },
  );
  if (p === "exa") {
    const start = spec.workspace.start;
    spec.workspace = {
      ...spec.workspace,
      start: async (gateway) => {
        const server = await start(gateway);
        return {
          ...server,
          invoke: async (call) => {
            const at = gateway.wire.length;
            const out = await server.invoke(call);
            const previous = t.wire[at];
            if (out.error && previous) {
              const extract = (text: string) => ({ content: [{ type: "text", text }], isError: true });
              const ref = t.spans.findIndex((s) => s.wire[0] === at && s.wire[1] === at + 1);
              const old = actions(tr)[ref]?.output;
              if (old && errorStamp(out.output, old)) {
                ensure(
                  same(previous.reply, extract(old)) &&
                    same(gateway.wire[at].reply, extract(out.output)),
                  "Unexpected error shape",
                );
                clocks++;
                gateway.wire[at].reply = structuredClone(previous.reply);
                return { ...out, output: old };
              }
            }
            return out;
          },
        };
      },
    };
  }
  const infer: Infer = async (req) => {
    const turn = tr.turns[step++];
    ensure(turn && turn.requestHash === digest(req), "Model request mismatch at " + step);
    const { ms, requestHash, actions, forecastInput, ...reply } = turn;
    return structuredClone(reply);
  };
  const counter: Counter = async (body, f) => {
    const r = tr.admissions![count++];
    ensure(
      r && r.turn === step && r.body === digest(body) && r.forecast === f,
      "Count request mismatch",
    );
    return r.count;
  };
  const replay = await runWorkflow(job, label, infer, meter, spec, counter);
  ensure(
    step === tr.turns.length && response === used.length && count === tr.admissions.length,
    "Unconsumed recording",
  );
  const noMs = <T extends { ms: number }>({ ms, ...rest }: T) => rest;
  ensure(
    same(replay.trace.tools, tr.tools) && same(replay.spans, t.spans) && same(replay.wire, t.wire),
    "Tool or reply drift",
  );
  ensure(
    same(
      replay.frames.map((f) => f.native),
      t.frames.map((f) => f.native),
    ) && same(replay.resolved, t.resolved),
    "Display drift",
  );
  ensure(replay.trace.reason === tr.reason && replay.trace.status === tr.status, "Stop mismatch");
  ensure(
    same(replay.exchanges.map(noMs), t.exchanges.map(noMs)) &&
      same(actions(replay.trace).map(noMs), actions(tr).map(noMs)),
    "Exchange or action drift",
  );
  ensure(same(replay.trace.admissions!.map(noMs), tr.admissions.map(noMs)), "Admission drift");
  const result = summarizeRaw({ ...raw, trial: replay, hash: digest(replay) }, label, spec);
  ensure(
    digest(result.scored) === digest(verdict) &&
      result.sdk.passed === verdict.pass &&
      digest(result.entry.packet) === digest(entry.packet),
    "Replayed verdict changed",
  );
  return {
    label,
    trial: job.id,
    recording: raw.hash,
    turns: step,
    measurements: count,
    upstream: response,
    mcpReplies: t.wire.length,
    displays: t.frames.length,
    restoredClocks: clocks,
    pass: +result.scored.pass,
  };
}
if (import.meta.main) {
  const n = Number(process.argv[2] ?? schedule.length);
  ensure(Number.isInteger(n) && n > 0 && n <= schedule.length, "Choose a completed schedule prefix");
  const output = [];
  for (const d of schedule.slice(0, n)) {
    const rows = verifyBatch(localBatch(d.label, experiment), experiment);
    for (const row of rows) {
      try {
        output.push(await rehearse(row));
      } catch (error) {
        console.error(d.label, row.job.id);
        throw error;
      }
    }
  }
  process.stdout.write(sheet(output));
}
