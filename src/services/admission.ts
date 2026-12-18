import { audit, forecast, request, usage, type Trace } from "../agent.ts";
import { inferenceCost, limits } from "../budget.ts";
import { digest, ensure } from "../core.ts";
import type { Batch } from "../passages/batch.ts";
import type { Result } from "../passages/record.ts";
import { observations } from "./metrics.ts";
import { paired } from "./study.ts";

// The selection is a function of archived attempts alone. A control checks the
// actual last input of an admitted request, including schemas and tool outputs.
export function targets(rows: Result[], batches: Batch[]) {
  const observed = observations(rows, batches);
  const main = rows.filter((_, i) => observed[i].cohort === "main");
  const first = [...Map.groupBy(main, (r) => paired(r.job).provider + "/" + r.job.channel).values()].map(
    (g) => g[0],
  );
  return [
    ...first.map((r) => ({ ...r, kind: "control" as const })),
    ...main.filter((r) => r.entry.admissionOver > 0).map((r) => ({ ...r, kind: "stop" as const })),
  ];
}
type Target = ReturnType<typeof targets>[number];
export function reconstruct(target: Target, trace: Trace) {
  const { entry, kind, job } = target;
  const turns = kind === "control" ? trace.turns.slice(0, -1) : trace.turns;
  const used = usage(turns);
  const input = audit({ ...trace, turns, status: "exhausted" });
  const req = request(trace, input, limits.output - used.output);
  const forecastInput = forecast(req).input;
  ensure(
    trace.model === job.model &&
      (kind === "control"
        ? digest(req) === entry.turns.at(-1)?.request
        : trace.reason === "input admission" &&
          used.input + forecastInput === limits.input + entry.admissionOver),
    "Wrong admission prefix",
  );
  const { model, instructions, tools, reasoning, parallel_tool_calls } = req;
  const body = { model, instructions, input, reasoning, parallel_tool_calls, tools };
  return {
    body,
    req,
    proof: {
      rawHash: entry.rawHash,
      kind,
      requestHash: digest(req),
      countHash: digest(body),
      forecastInput,
      allowance: inferenceCost(model, { input: forecastInput, output: 0, cached: 0 }),
    },
  };
}
export type Measurement = ReturnType<typeof reconstruct>["proof"] & { count: number };
export function checkCounts(selection: Target[], measures: Measurement[]) {
  ensure(selection.length > 0 && selection.length === measures.length, "Incomplete count diagnostic");
  const rows = selection.map(({ entry, kind, job, label }, i) => {
    const m = measures[i],
      last = entry.turns.at(-1)!;
    const expected = kind === "control" ? last.usage.input : 0;
    const used = entry.usage.input - expected;
    ensure(
      m.rawHash === entry.rawHash &&
        kind === m.kind &&
        [m.countHash, m.requestHash].every((v) => /^[0-9a-f]{64}$/.test(v)) &&
        Number.isSafeInteger(m.count) &&
        m.count > 0 &&
        m.count <= m.forecastInput &&
        m.allowance === inferenceCost(job.model, { input: m.forecastInput, cached: 0, output: 0 }) &&
        (kind === "control"
          ? last.request === m.requestHash && m.forecastInput + used <= limits.input
          : used + m.forecastInput === limits.input + entry.admissionOver),
      "Invalid token count result",
    );
    return {
      label,
      trial: job.id,
      kind,
      used,
      forecast: m.forecastInput,
      count: m.count,
      expected: expected || "",
      margin: limits.input - used - m.count,
      allowance: m.allowance,
    };
  });
  const tolerance = Math.max(
    0,
    ...rows.filter((r) => r.kind === "control").map((r) => Math.abs(r.count - Number(r.expected))),
  );
  return rows.map((r) => ({
    ...r,
    outcome:
      r.kind === "control"
        ? r.count === r.expected
          ? "exact"
          : "different"
        : r.margin >= tolerance
          ? "fits"
          : r.margin < -tolerance
            ? "exceeds"
            : "ambiguous",
  }));
}
