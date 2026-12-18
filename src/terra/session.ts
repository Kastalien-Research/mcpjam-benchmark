import { digest, ensure, now, elapsed, type Args, type Tool } from "../core.ts";
import { AjvJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/ajv";
import { type FreshTask } from "../passages/fresh.ts";
import type { Provider } from "../services/providers.ts";
import { config } from "../services/providers.ts";
import { restricted } from "../services/study.ts";
import { requiresSearch } from "../passages/tasks.ts";
import { question, protocol, model, type Channel, type Stage, parseAnswer, decode } from "./protocol.ts";
import { grade, present, type Action, type Receipt, type Submission } from "./judge.ts";
import { cost, request, unpack, type Infer, type Reply } from "./model.ts";
import type { Invocation } from "./workspace.ts";

export type Job = {
  session: string;
  provider: Provider;
  task: FreshTask;
  channel: Channel;
  mode: "fixture" | "frozen" | "live";
};
export type Host = { list: Tool[]; invoke: (calls: Invocation[]) => Promise<Action[]> };
export type Turn = { requestHash: string; reply: Reply; actions: Action[]; outputs: string[] };
export type Trace = { protocol: typeof protocol; job: Job; tools: Tool[]; turns: Turn[]; ms: number };

export async function run(job: Job, host: Host, infer: Infer, checkpoint?: (turns: Turn[]) => void) {
  const start = now();
  const trace: Trace = { protocol, job, tools: host.list, turns: [], ms: 0 };
  const history: Args[] = [];
  for (const stage of [0, 1] as Stage[]) {
    history.push({ role: "user", content: question(job.task, stage) });
    for (;;) {
      const req = request(job.provider, job.task, stage, host.list, history);
      const requestHash = digest(req);
      const reply = await infer(req);
      const { calls, answer } = unpack(reply.output);
      history.push(...reply.output);
      const actions = calls.length ? await host.invoke(calls) : [];
      ensure(actions.length === calls.length, "Lost tool response");
      const outputs = actions.map((a) => {
        const v = present(job.provider, job.channel, job.session, a);
        history.push({ type: "function_call_output", call_id: a.callId, output: v.body });
        return v.deliveryHash;
      });
      trace.turns.push({ requestHash, reply, actions, outputs });
      checkpoint?.(trace.turns);
      if (answer !== undefined) {
        parseAnswer(job.task, stage, answer);
        break;
      }
    }
  }
  trace.ms = elapsed(start);
  return { trace, report: audit(trace) };
}

// Independently reconstruct every generation request and its evidence frontier.
// A reply becomes citable only when a later submitted request contains it.
export function audit(trace: Trace) {
  ensure(trace.protocol === protocol, "Unknown protocol");
  const { job, tools } = trace;
  const { channel, task, provider: p, session } = job;
  const allowed = channel === "api" ? ["api_post", "execute_js"] : [...config[p].names, "execute_js"];
  ensure(
    allowed.length === tools.length && allowed.every((n) => tools.some((t) => t.name === n)),
    "Wrong tool menu",
  );
  const history: Args[] = [{ role: "user", content: question(task, 0) }];
  // Leave optional server arguments optional at generation time. As an
  // independent audit, check accepted calls against the advertised schema.
  const validator = new AjvJsonSchemaValidator();
  const schemas = new Map(tools.map((t) => [t.name, validator.getValidator(t.parameters)]));
  const deliveries: Receipt[][] = [],
    submissions: Submission[] = [];
  const ids = new Set<string>();
  let input = 0,
    output = 0,
    cached = 0,
    written = 0,
    reasoning = 0,
    inference = 0,
    service = 0,
    requests = 0,
    blocked = 0,
    toolErrors = 0,
    peakInput = 0;
  let searches = 0,
    restrictedOpening = 0,
    unrestricted = 0,
    estimated = 0;
  for (const turn of trace.turns) {
    ensure(submissions.length < 2, "Generation after completion");
    const stage = submissions.length as Stage;
    ensure(turn.requestHash === digest(request(p, task, stage, tools, history)), "Changed model input");
    const u = turn.reply.usage;
    inference += cost(u);
    input += u.input;
    output += u.output;
    cached += u.cached;
    written += u.written;
    reasoning += u.reasoning;
    peakInput = Math.max(peakInput, u.input);
    const { calls, answer } = unpack(turn.reply.output);
    ensure(
      turn.actions.length === calls.length && turn.outputs.length === calls.length,
      "Missing action",
    );
    history.push(...turn.reply.output);
    for (const [i, c] of calls.entries()) {
      ensure(!ids.has(c.call_id), "Duplicate tool call");
      ids.add(c.call_id);
      const a = turn.actions[i];
      ensure(a.callId === c.call_id && a.name === c.name, "Changed call");
      if (!a.error)
        ensure(schemas.get(c.name)?.(a.args).valid, "Accepted arguments outside the advertised schema");
      if (!a.error || a.exchanges.length || a.reply !== undefined)
        ensure(
          allowed.includes(a.name) && digest(a.args) === digest(decode(c.arguments)),
          "Changed arguments",
        );
      if (a.error) toolErrors++;
      for (const e of a.exchanges) {
        ensure(Number.isSafeInteger(e.cost) && e.cost >= 0, "Invalid service cost");
        if (e.basis === "blocked") blocked++;
        else {
          requests++;
          if (e.basis !== "reported") estimated++;
          if (e.path === config[p].search) {
            searches++;
            if (!restricted(p, e.body)) unrestricted++;
            else if (!stage && e.status === 200) restrictedOpening++;
          }
        }
        service += e.cost;
      }
      const v = present(p, channel, session, a);
      ensure(turn.outputs[i] === v.deliveryHash, "Changed delivery");
      history.push({ type: "function_call_output", call_id: c.call_id, output: v.body });
      deliveries.push(v.receipts);
    }
    if (answer !== undefined) {
      parseAnswer(task, stage, answer);
      submissions.push({ answer, end: deliveries.length });
      if (stage === 0) history.push({ role: "user", content: question(task, 1) });
    }
  }
  const outcome = grade(p, task, deliveries, submissions);
  const policy = !requiresSearch(task) || (restrictedOpening > 0 && !unrestricted);
  const verdict = { ...outcome, policy, pass: outcome.pass && policy };
  return {
    protocol,
    model,
    ...job,
    package: config[p].packageName,
    version: config[p].version,
    turns: trace.turns.length,
    actions: ids.size,
    requests,
    searches,
    restrictedOpening,
    unrestricted,
    blocked,
    toolErrors,
    estimated,
    input,
    output,
    cached,
    written,
    reasoning,
    peakInput,
    ms: trace.ms,
    inferenceNanoUSD: inference,
    serviceNanoUSD: service,
    traceHash: digest(trace),
    verdict,
  };
}
export type Report = ReturnType<typeof audit>;
