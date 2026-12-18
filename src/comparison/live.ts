import { parseArgs } from "node:util";
import { AjvJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/ajv";
import { PromptResult } from "@mcpjam/sdk";
import { runnerVersion } from "../mcp.ts";
import { digest, ensure, read, save, type Tool, type Args } from "../core.ts";
import { money } from "../budget.ts";
import { secret } from "../credentials.ts";
import { config, providers, type Provider } from "../services/providers.ts";
import { upstream } from "../services/meter.ts";
import { workspace } from "../terra/workspace.ts";
import { present, type Action } from "../terra/judge.ts";
import { model } from "../terra/protocol.ts";
import { unpack, reservation, type Infer } from "../terra/model.ts";
import { captures, paid, room, provenance, stop } from "./batch.ts";
import {
  assignments,
  assess,
  inventorySteps,
  isSearch,
  session,
  witnesses,
  type Assignment,
  type Witness,
} from "./inventory.ts";
import { conduct, project, submitted, summarize, type Event } from "./engine.ts";

type Run = { job: Assignment; events: Event[]; tools: Tool[]; actions: Action[][]; ms: number };
type Host = Awaited<ReturnType<typeof workspace>>;
export async function inventory(
  job: Assignment,
  host: Host,
  infer: Infer,
  log: (e: Event) => void,
): Promise<Run> {
  const start = Date.now();
  const tools = host.list;
  const actions: Action[][] = [];
  const events = await conduct(
    inventorySteps(job, tools),
    infer,
    async (calls) => {
      const group = await host.invoke(calls);
      actions.push(group);
      return group.map((a) => ({
        output: present(job.provider, job.channel, session(job), a).body,
        error: !!a.error,
        ms: a.ms,
      }));
    },
    log,
  );
  return { job, events, tools, actions, ms: Date.now() - start };
}
const menu = (a: Assignment) => [
  ...(a.channel === "api" ? ["api_post"] : config[a.provider].names),
  "execute_js",
];

export function livePacket(trace: Run) {
  const { job, events, actions, tools } = trace;
  const names = menu(job);
  ensure(
    tools.length === names.length && names.every((n) => tools.some((t) => t.name === n)),
    "Incomplete tool surface",
  );
  const validator = new AjvJsonSchemaValidator();
  const check = new Map(tools.map((t) => [t.name, validator.getValidator(t.parameters)]));
  let index = 0;
  const projected = project(inventorySteps(job, tools), events);
  const turns = projected.map(({ calls, ...t }, turn) => {
    const group = calls.length ? actions[index++] : [];
    ensure(group.length === calls.length, "Missing actions");
    const ids = unpack(events[turn].reply.output).calls;
    const results = group.map((a, j) => {
      const call = calls[j];
      ensure(
        a.name === call.name && a.callId === ids[j].call_id && digest(a.args) === digest(call.args),
        "Mismatched action",
      );
      if (!a.error || a.exchanges.length)
        ensure(check.get(a.name)?.(a.args).valid, "Unvalidated arguments");
      const shown = present(job.provider, job.channel, session(job), a);
      ensure(
        shown.body === call.result.output && a.ms === call.result.ms && !!a.error === call.result.error,
        "Incorrect delivery",
      );
      return {
        name: a.name,
        ms: a.ms,
        failed: !!a.error,
        callHash: digest(a.callId),
        deliveryHash: shown.deliveryHash,
        requests: a.exchanges.map((e) => ({
          path: e.path,
          status: e.status,
          cost: e.cost,
          basis: e.basis,
          ms: e.ms,
          requestHash: digest(e.body),
          responseHash: digest(e.response),
        })),
        evidence: shown.receipts.flatMap((r) => witnesses(job.provider, r)),
      };
    });
    return { ...t, calls: results };
  });
  ensure(index === actions.length, "Unmatched actions");
  return { job, turns, ms: trace.ms, traceHash: digest(trace), toolsHash: digest(trace.tools) };
}
export type LivePacket = ReturnType<typeof livePacket>;
const hash = (s: string) => /^[a-f0-9]{64}$/.test(s);
const natural = (n: number) => Number.isSafeInteger(n) && n >= 0;
export function liveScore(packet: LivePacket) {
  const { job, turns } = packet,
    cfg = config[job.provider];
  const steps = inventorySteps(job, []);
  const answers: Args[] = [],
    seen = new Map<string, string>(),
    callIDs = new Set<string>();
  const byStage: Witness[][] = [[], []];
  let searched = false,
    searches = 0,
    reads = 0,
    estimated = 0,
    blocked = 0,
    failed = 0,
    service = 0,
    followup = 0,
    repeat = 0,
    firstEnd = 0;
  const openingRequests = new Set<string>();
  ensure(hash(packet.traceHash) && hash(packet.toolsHash) && natural(packet.ms), "Invalid trace");
  for (const [i, t] of turns.entries()) {
    const stage = answers.length;
    ensure(hash(t.hash) && stage < steps.length, "Unexpected turn");
    if (t.answer !== undefined) {
      ensure(t.calls.length === 0, "Mixed answer and tool call");
      if (!stage) firstEnd = i + 1;
      answers.push(submitted(steps[stage], t.answer));
      continue;
    }
    ensure(t.calls.length, "Incomplete model turn");
    for (const c of t.calls) {
      ensure(
        menu(job).includes(c.name) &&
          natural(c.ms) &&
          hash(c.deliveryHash) &&
          hash(c.callHash) &&
          !callIDs.has(c.callHash),
        "Invalid tool receipt",
      );
      callIDs.add(c.callHash);
      if (c.failed) failed++;
      for (const req of c.requests) {
        ensure(
          hash(req.requestHash) && hash(req.responseHash) && natural(req.ms) && natural(req.cost),
          "Unverifiable service request",
        );
        if (req.basis === "blocked") {
          ensure(req.cost === 0, "Charge on blocked attempt");
          blocked++;
          continue;
        }
        ensure(
          req.status === 200 &&
            (req.path === cfg.search || req.path === cfg.read) &&
            ["estimate", "reported"].includes(req.basis),
          "Unresolved service operation",
        );
        service += req.cost;
        estimated += Number(req.basis === "estimate");
        if (isSearch(job, req.path, req.status)) {
          searches++;
          if (stage === 0) searched = true;
        } else reads++;
        const signature = req.path + req.requestHash;
        if (stage) {
          followup++;
          repeat += Number(openingRequests.has(signature));
        } else openingRequests.add(signature);
      }
      for (const w of c.evidence) {
        ensure(
          !c.failed &&
            c.requests.some((e) => e.status === 200) &&
            hash(w.passageHash) &&
            hash(w.sourceHash) &&
            (!seen.has(w.ref) || seen.get(w.ref) === c.callHash + w.passageHash),
          "Invalid source binding",
        );
        seen.set(w.ref, c.callHash + w.passageHash);
        byStage[stage].push(w);
      }
    }
  }
  const usage = summarize(turns),
    after = summarize(turns.slice(firstEnd));
  return {
    ...assess(answers, byStage, searched),
    ...usage,
    ms: packet.ms,
    service,
    total: service + usage.inference,
    searches,
    reads,
    estimated,
    blocked,
    failed,
    followup,
    repeat,
    followupInput: after.input,
    followupInference: after.inference,
  };
}

export function inspector(trace: Run, score: ReturnType<typeof liveScore>) {
  const { job, events, tools } = trace;
  const steps = inventorySteps(job, tools);
  const prompts = steps.map((s) => String(s.input[0].content));
  const messages: ConstructorParameters<typeof PromptResult>[0]["messages"] = [
    { role: "user", content: prompts[0] },
  ];
  const toolCalls: { toolName: string; arguments: Args }[] = [];
  let text = "",
    stage = 0,
    index = 0;
  for (const e of events) {
    const { answer } = unpack(e.reply.output);
    if (answer !== undefined) {
      text = answer;
      messages.push({ role: "assistant", content: answer });
      if (++stage < 2) messages.push({ role: "user", content: prompts[stage] });
      continue;
    }
    const group = trace.actions[index++];
    messages.push({
      role: "assistant",
      content: group.map((a) => ({
        type: "tool-call" as const,
        toolCallId: a.callId,
        toolName: a.name,
        input: a.args,
      })),
    });
    for (const [i, a] of group.entries()) {
      toolCalls.push({ toolName: a.name, arguments: a.args });
      messages.push({
        role: "tool",
        content: [
          {
            type: "tool-result",
            toolCallId: a.callId,
            toolName: a.name,
            output: { type: "text", value: e.results[i].output },
          },
        ],
      });
    }
  }
  const evaluation = new PromptResult({
    provider: "openai",
    model,
    prompt: prompts.join("\n"),
    messages,
    text,
    toolCalls,
    recordedContext: {
      model,
      engineVersion: runnerVersion,
      toolDefinitions: tools,
      systemPrompt: steps[0].instructions,
    },
    usage: {
      inputTokens: score.input,
      outputTokens: score.output,
      totalTokens: score.input + score.output,
    },
    latency: {
      e2eMs: trace.ms,
      llmMs: score.modelMs,
      mcpMs:
        job.channel === "mcp"
          ? trace.actions.reduce(
              (n, g) => n + Math.max(0, ...g.filter((a) => a.name !== "execute_js").map((a) => a.ms)),
              0,
            )
          : 0,
    },
  }).toEvalResult({
    caseTitle: session(job),
    passed: score.pass,
    failOnToolError: false,
    metadata: { ...job, traceHash: digest(trace), protocol: "inventory-1" },
  });
  ensure(
    evaluation.passed === score.pass &&
      evaluation.actualToolCalls?.length === toolCalls.length &&
      evaluation.tokens?.total === score.input + score.output,
    "Invalid Inspector export",
  );
  return evaluation;
}

async function run(round: number, label: string, project?: string) {
  const keys = new Map<Provider, string>();
  for (const p of providers) keys.set(p, await secret(config[p].key, project));
  await paid(
    label,
    assignments(round),
    project,
    async (job, _i, infer, budget, log) => {
      const p = job.provider;
      const host = await workspace(p, job.channel, upstream(p, keys.get(p)!, true), budget);
      try {
        const trace = await inventory(job, host, infer, log);
        const score = liveScore(livePacket(trace));
        const evaluation = inspector(trace, score);
        console.log(
          session(job),
          score.pass ? "pass" : "miss",
          score.fields.filter((r) => r.grounded).length + "/6 supported",
          score.followup,
          "follow-up requests",
          score.blocked,
          "blocked",
        );
        return { data: { trace, evaluation }, charged: score.total };
      } finally {
        await host.close();
      }
    },
    [...keys.values()],
  );
}
export function exportLive(label: string, round: number) {
  const { rows, ...meta } = captures<{ trace: Run; evaluation: ReturnType<typeof inspector> }>(
    label,
    assignments(round),
  );
  const packets = rows.map(({ trace, evaluation }) => {
    const packet = livePacket(trace);
    ensure(
      evaluation.passed === liveScore(packet).pass &&
        evaluation.tokens?.total === summarize(packet.turns).input + summarize(packet.turns).output,
      "Inspector mismatch",
    );
    return packet;
  });
  const data = { ...meta, round, ...provenance(), packets };
  return { ...data, seal: digest(data) };
}
export type Inventory = ReturnType<typeof exportLive>;
export function replayLive(data: Inventory) {
  const { seal, ...rest } = data;
  ensure(
    seal === digest(rest) && digest(data.packets.map((p) => p.job)) === digest(assignments(data.round)),
    "Changed live plan or records",
  );
  for (const [k, v] of Object.entries(provenance()))
    ensure(digest(data[k as keyof Inventory]) === digest(v), "Wrong environment");
  const rows = data.packets.map((packet) => ({ job: packet.job, score: liveScore(packet) }));
  ensure(rows.reduce((s, r) => s + r.score.total, 0) === data.charge, "Cost mismatch");
  return rows;
}
if (import.meta.main) {
  const { positionals, values: v } = parseArgs({
    allowPositionals: true,
    options: {
      label: { type: "string" },
      live: { type: "boolean" },
      project: { type: "string" },
      out: { type: "string" },
    },
  });
  const [op, n] = positionals;
  try {
    if (op === "check") {
      const d = read<Inventory>(n);
      console.log(d.label, replayLive(d).length, "live attempts verified", money(d.charge));
    } else {
      const round = Number(n);
      if (op === "plan")
        console.log(
          assignments(round),
          "headroom",
          money(room("runs")),
          "reservation",
          money(reservation),
        );
      else {
        ensure(v.label && (op === "run" || op === "export"), "Use plan, run, check or export");
        if (op === "run") {
          ensure(v.live, "Running the model costs money. Supply --live");
          await run(round, v.label, v.project);
        }
        const d = exportLive(v.label, round);
        replayLive(d);
        if (v.out) save(v.out, d);
        console.log(d.label, d.packets.length, "verified", money(d.charge));
      }
    }
  } catch (e) {
    stop(e);
  }
}
