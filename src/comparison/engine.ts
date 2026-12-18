import { AjvJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/ajv";
import { type Args, type Tool, digest, ensure, record } from "../core.ts";
import { cost, structuredRequest, unpack, type Infer, type Reply, type Usage } from "../terra/model.ts";
import { decode } from "../terra/protocol.ts";
import type { Invocation } from "../terra/workspace.ts";

export const object = (properties: Args) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
export const text = { type: ["string", "null"] };
export const number = { type: ["number", "null"] };
export const field = (value: Args = text) => object({ value, ref: text });
export type Step = { name: string; schema: Args; input: Args[]; tools: Tool[]; instructions: string };
export type Result = { output: string; error: boolean; ms: number };
export type Event = { hash: string; reply: Reply; results: Result[] };
export type PublicTurn = {
  usage: Usage;
  ms: number;
  hash: string;
  calls: { name: string; args: Args; result: Result }[];
  answer?: string;
};
export const user = (payload: unknown) => ({ role: "user", content: JSON.stringify(payload) });
export function submitted(spec: Step, s: string) {
  const obj = decode(s);
  ensure(
    record(obj) && new AjvJsonSchemaValidator().getValidator(spec.schema)(obj).valid,
    "Submission contract violated",
  );
  return obj;
}
export function parameters(s: string) {
  const v = decode(s);
  ensure(record(v), "Invalid argument object");
  return v;
}

export function requestFor(step: Step, history: Args[]) {
  return structuredRequest(
    step.instructions,
    { type: "json_schema", name: step.name, strict: true, schema: step.schema },
    step.tools,
    history,
  );
}

// A continuation only receives its own history and the current contract.
// Reasoning items stay in private checkpoints. Never promote scripted tool
// messages, source text or an answer from another condition into instructions.
export async function conduct(
  steps: Step[],
  infer: Infer,
  invoke: (batch: Invocation[]) => Promise<Result[]>,
  checkpoint: (event: Event) => void,
) {
  const history: Args[] = [],
    events: Event[] = [];
  for (const step of steps) {
    history.push(...step.input);
    for (;;) {
      const req = requestFor(step, history),
        hash = digest(req),
        reply = await infer(req);
      const { calls, answer } = unpack(reply.output);
      const results = calls.length ? await invoke(calls) : [];
      const e = { hash, reply, results };
      events.push(e);
      checkpoint(e);
      append(history, e);
      if (answer !== undefined) {
        submitted(step, answer);
        break;
      }
    }
  }
  return events;
}
function append(history: Args[], e: Event) {
  const { calls } = unpack(e.reply.output);
  ensure(calls.length === e.results.length, "Mismatched result count");
  history.push(...e.reply.output);
  calls.forEach((c, i) =>
    history.push({ type: "function_call_output", call_id: c.call_id, output: e.results[i].output }),
  );
}

// Recreate requests from private receipts. No privileged fields from these
// records are needed to check a published controlled task.
export function project(steps: Step[], events: Event[]) {
  const history: Args[] = [],
    ids = new Set<string>(),
    turns: PublicTurn[] = [];
  let index = 0;
  for (const step of steps) {
    history.push(...step.input);
    for (;;) {
      const e = events[index++];
      ensure(e && digest(requestFor(step, history)) === e.hash, "Request or history drift");
      const { calls, answer } = unpack(e.reply.output);
      append(history, e);
      turns.push({
        usage: e.reply.usage,
        ms: e.reply.ms,
        hash: e.hash,
        calls: calls.map((c, i) => {
          ensure(
            !ids.has(c.call_id) && step.tools.some((t) => t.name === c.name),
            "Unknown call or reused identifier",
          );
          ids.add(c.call_id);
          return { name: c.name, args: parameters(c.arguments), result: e.results[i] };
        }),
        ...(answer !== undefined ? { answer } : {}),
      });
      if (answer !== undefined) {
        submitted(step, answer);
        break;
      }
    }
  }
  ensure(index === events.length, "Unexpected trailing turns");
  return turns;
}
export function summarize(turns: Pick<PublicTurn, "usage" | "ms">[]) {
  const add = (f: (u: Usage) => number) => turns.reduce((s, t) => s + f(t.usage), 0);
  ensure(
    turns.length > 0 && turns.every((t) => Number.isFinite(t.ms) && t.ms >= 0),
    "Missing generation or invalid time",
  );
  return {
    turns: turns.length,
    input: add((u) => u.input),
    output: add((u) => u.output),
    inference: add(cost),
    modelMs: turns.reduce((s, t) => s + t.ms, 0),
  };
}
export function validateTurns(steps: Step[], turns: PublicTurn[]) {
  const answers: Args[] = [];
  for (const t of turns) {
    const spec = steps[answers.length];
    ensure(spec && /^[a-f0-9]{64}$/.test(t.hash), "Invalid or unexpected generation");
    if (t.answer !== undefined) {
      ensure(!t.calls.length, "Submission with outstanding tools");
      answers.push(submitted(spec, t.answer));
    } else {
      ensure(
        t.calls.length &&
          t.calls.every((c) => spec.tools.some((tool) => tool.name === c.name) && c.result.ms >= 0),
        "Unadvertised tool",
      );
    }
  }
  ensure(answers.length === steps.length, "Incomplete submission");
  return answers;
}
