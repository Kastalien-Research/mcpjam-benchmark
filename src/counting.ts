import type { Request } from "./agent.ts";
import { inferenceCost, limits, type Budget, type Model } from "./budget.ts";
import { digest, ensure, record } from "./core.ts";

// Count the very same conversation and tool catalogue as the generation.
// Output limits and storage settings do not affect input tokens.
export function countBody({
  model,
  instructions,
  input,
  reasoning,
  parallel_tool_calls,
  tools,
}: Request) {
  return { model, instructions, input, reasoning, parallel_tool_calls, tools } as const;
}
export const countLabel = "openai-input-count-allowance";
export const allowance = (model: Model, forecast: number) =>
  inferenceCost(model, { input: forecast, output: 0, cached: 0 });

export type Counter = (
  body: ReturnType<typeof countBody>,
  forecast: number,
  ms: number,
) => Promise<number>;
export function counter(key: string, budget: Budget): Counter {
  return async (body, forecast, ms) => {
    // The count receipt carries no tariff. Retain the old study's full
    // allowance in the shared ledger, separate from the agent's costs.
    budget.reserve(countLabel, allowance(body.model, forecast));
    const res = await fetch("https://api.openai.com/v1/responses/input_tokens", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      redirect: "error",
      signal: AbortSignal.timeout(Math.min(30000, ms)),
    });
    ensure(res.ok, "Count HTTP " + res.status);
    const data: unknown = await res.json();
    ensure(
      record(data) &&
        data.object === "response.input_tokens" &&
        typeof data.input_tokens === "number" &&
        validCount(data.input_tokens, forecast),
      "Invalid count response",
    );
    return data.input_tokens;
  };
}
export const validCount = (n: number, forecast: number) =>
  Number.isSafeInteger(n) && n > 0 && n <= forecast;

export type Admission = {
  turn: number;
  request: string;
  body: string;
  used: number;
  forecast: number;
  count: number;
  ms: number;
};
export const holds = (model: Model, receipts?: Admission[]) =>
  (receipts ?? []).reduce((n, r) => n + allowance(model, r.forecast), 0);

type Step = { request: string; usage: { input: number }; forecastInput?: number };
// For an admitted request the independent model usage receipt must agree
// exactly. A denied request never receives a generation or a tool call.
export function checkAdmissions(turns: Step[], receipts: Admission[], reason: string) {
  let i = 0,
    used = 0;
  const check = (turn: number, r: Admission) => {
    ensure(
      r &&
        r.turn === turn &&
        r.used === used &&
        Number.isSafeInteger(r.forecast) &&
        used + r.forecast > limits.input &&
        validCount(r.count, r.forecast) &&
        [r.request, r.body].every((x) => /^[0-9a-f]{64}$/.test(x)) &&
        Number.isSafeInteger(r.ms) &&
        r.ms >= 0,
      "Invalid admission measurement",
    );
  };
  for (const [j, t] of turns.entries()) {
    const f = t.forecastInput;
    ensure(
      f !== undefined &&
        Number.isSafeInteger(f) &&
        f >= t.usage.input &&
        used + t.usage.input <= limits.input,
      "Missing forecast or input overrun",
    );
    if (used + f > limits.input) {
      const r = receipts[i++];
      check(j, r);
      ensure(
        r.forecast === f && r.request === t.request && r.count === t.usage.input,
        "Count and model usage differ",
      );
    }
    used += t.usage.input;
  }
  if (reason === "input admission" || (reason === "time" && i < receipts.length)) {
    const r = receipts[i++];
    check(turns.length, r);
    ensure(
      used + r.count > limits.input === (reason === "input admission"),
      "Incorrect admission outcome",
    );
  }
  ensure(i === receipts.length, "Unexpected count receipt");
}
export function checkRequest(req: Request, r: Admission, forecast: number) {
  ensure(
    r.request === digest(req) && r.body === digest(countBody(req)) && r.forecast === forecast,
    "Counted different input",
  );
}
