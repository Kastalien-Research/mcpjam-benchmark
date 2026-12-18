import { ensure, elapsed, now, record, type Args, type Tool } from "../core.ts";
import type { Budget } from "../budget.ts";
import type { FreshTask } from "../passages/fresh.ts";
import type { Provider } from "../services/providers.ts";
import { native, format, instructions, model, type Stage } from "./protocol.ts";
import { runtimePolicy, type Invocation } from "./workspace.ts";

export function request(p: Provider, task: FreshTask, stage: Stage, tools: Tool[], history: Args[]) {
  return structuredRequest(instructions + "\n" + runtimePolicy(p), format(task, stage), tools, history);
}

export function structuredRequest(
  instructions: string,
  format: { type: "json_schema"; name: string; strict: true; schema: Args },
  tools: Tool[],
  history: Args[],
) {
  return {
    model,
    store: false,
    service_tier: "default",
    truncation: "disabled",
    reasoning: { effort: native.effort },
    include: ["reasoning.encrypted_content"],
    instructions,
    max_output_tokens: native.output,
    parallel_tool_calls: true,
    tools: tools.map((t) => ({
      type: "function",
      name: t.name,
      description: t.description,
      parameters: t.parameters,
      strict: false,
    })),
    input: [...history],
    text: { format },
  };
}
export type Request = ReturnType<typeof request>;
export type Usage = {
  input: number;
  cached: number;
  written: number;
  output: number;
  reasoning: number;
};
export type Reply = { output: Args[]; usage: Usage; ms: number };
export type Infer = (request: Request) => Promise<Reply>;

// In billionths of a dollar, Standard processing, default 30 minute writes.
// Reasoning is already included in output. The long-context tier applies
// to the entire request, only when input exceeds 272,000 tokens.
export function cost(u: Usage) {
  const { input, cached, written, output, reasoning } = u;
  ensure(
    [input, cached, written, output, reasoning].every((x) => Number.isSafeInteger(x) && x >= 0) &&
      input >= cached + written &&
      input <= native.input &&
      output <= native.output &&
      reasoning <= output,
    "Invalid Terra usage",
  );
  return (
    ((input - cached - written) * 1000 + cached * 50 + written * 1250) * (input > 272_000 ? 2 : 1) +
    output * (input > 272_000 ? 7500 : 5000)
  );
}
// Reserve a true upper bound before dispatch. No token ceiling is inferred
// from JSON size. A funding stop is an incomplete experiment, never a grade.
export const reservation = cost({
  input: native.input,
  cached: 0,
  written: native.input,
  output: native.output,
  reasoning: 0,
});
export function usage(data: unknown): Usage {
  ensure(record(data), "Missing Terra usage");
  const input = record(data.input_tokens_details) ? data.input_tokens_details : {};
  const output = record(data.output_tokens_details) ? data.output_tokens_details : {};
  const writes = record(input.cache_write_tokens_details) ? input.cache_write_tokens_details : {};
  ensure(!writes.ttl_12h_tokens, "Unexpected cache retention");
  const u = {
    input: data.input_tokens as number,
    output: data.output_tokens as number,
    cached: (input.cached_tokens ?? 0) as number,
    written: (input.cache_write_tokens ?? writes.ttl_30m_tokens ?? 0) as number,
    reasoning: (output.reasoning_tokens ?? 0) as number,
  };
  cost(u);
  return u;
}

export function responses(key: string, budget: Budget): Infer {
  return async (req) => {
    const settle = budget.reserve("openai/" + model, reservation);
    const start = now();
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify(req),
      redirect: "error",
      signal: AbortSignal.timeout(300_000),
    });
    const data: unknown = await res.json();
    if (!res.ok) {
      const error = record(data) && record(data.error) ? data.error : {};
      // An explicit rejected request has no generation. Retain the full
      // hold for ambiguous failures and transport interruptions.
      if ([400, 401, 403, 404, 422].includes(res.status) && !Object.hasOwn(error, "usage")) settle(0);
      const safe = (s: unknown) =>
        typeof s === "string" && /^[a-zA-Z0-9_.[\]-]{1,100}$/.test(s) ? s : "";
      throw new Error(["Terra HTTP", res.status, safe(error.code), safe(error.param)].join(" ").trim());
    }
    ensure(record(data) && data.model === model, "Unexpected model snapshot");
    const u = usage(data.usage);
    settle(cost(u));
    ensure(
      data.status === "completed" && Array.isArray(data.output) && data.output.every(record),
      "Incomplete generation",
    );
    return { output: data.output, usage: u, ms: elapsed(start) };
  };
}

// Replay complete Responses items in order, including opaque reasoning items.
// Only the final text of a turn without calls can be a submission.
export function unpack(items: Args[]) {
  const calls: Invocation[] = [],
    texts: string[] = [];
  for (const item of items) {
    if (item.type === "reasoning") continue;
    if (item.type === "function_call") {
      ensure(
        typeof item.call_id === "string" &&
          item.call_id &&
          typeof item.name === "string" &&
          typeof item.arguments === "string",
        "Malformed call",
      );
      calls.push({ call_id: item.call_id, name: item.name, arguments: item.arguments });
    } else {
      ensure(
        item.type === "message" && item.role === "assistant" && Array.isArray(item.content),
        "Unexpected output item",
      );
      for (const b of item.content) {
        ensure(
          record(b) && b.type === "output_text" && typeof b.text === "string",
          "Unsupported or refused output",
        );
        texts.push(b.text);
      }
    }
  }
  ensure(calls.length || texts.length === 1, "Expected exactly one structured submission");
  return { calls, answer: calls.length ? undefined : texts[0] };
}
