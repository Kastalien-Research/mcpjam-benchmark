import { callArgs, forecast, request } from "../agent.ts";
import { inferenceCost, limits, type Bill } from "../budget.ts";
import { digest, ensure } from "../core.ts";
import type { Session } from "../live/trial.ts";
import type { Job } from "./plan.ts";

export type InterruptedOpening = { job: Job; started: string; session: Session; bills: Bill[] };
// This recovery path is deliberately narrow. It never resamples the
// original generation and cannot replay a billable tool call.
export function restoreOpening(x: InterruptedOpening, job: Job) {
  const { trace: t, exchanges, wire, spans } = x.session;
  const a = t.turns[0],
    call = a?.calls[0];
  ensure(
    job.measured &&
      job.channel === "mcp" &&
      digest(job) === digest(x.job) &&
      t.status === "invalid" &&
      t.model === job.model &&
      t.admissions?.length === 0 &&
      t.turns.length === 1 &&
      a.status === "completed" &&
      a.model === job.model &&
      a.calls.length === 1 &&
      a.actions.length === 0 &&
      !wire.length &&
      !exchanges.length &&
      !spans.length &&
      call.name !== "execute_js" &&
      callArgs(call) &&
      t.tools.some((tool) => tool.name === call.name) &&
      t.reason === "Model, budget or tool transport error at " + call.name + " code -32602",
    "Not an isolated parameter rejection",
  );
  const req = request(t, t.input, limits.output),
    cap = forecast(req);
  const charge = inferenceCost(job.model, a.usage);
  ensure(
    digest(req) === a.requestHash &&
      cap.input === a.forecastInput &&
      cap.input <= limits.input &&
      a.usage.input <= cap.input &&
      a.usage.output <= cap.output &&
      Number.isSafeInteger(a.ms) &&
      a.ms >= 0 &&
      Number.isSafeInteger(t.ms) &&
      t.ms >= a.ms &&
      t.ms < limits.ms &&
      x.bills.length === 1 &&
      x.bills[0].label === "openai" &&
      !x.bills[0].uncertain &&
      x.bills[0].amount === charge,
    "Unverified opening request, time or bill",
  );
  return {
    started: x.started,
    bills: x.bills,
    opening: { turn: a, elapsedMs: t.ms },
    proof: { hash: digest(x), request: a.requestHash, elapsedMs: t.ms, charge, tool: call.name },
  };
}
