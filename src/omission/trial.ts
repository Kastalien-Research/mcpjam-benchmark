import {
  actions,
  audit,
  instructions,
  runAgent,
  submissions,
  type Infer,
  type Trace,
  type Setup,
} from "../agent.ts";
import { digest, ensure, pair, tool, type Input } from "../core.ts";
import type { Model } from "../budget.ts";
import { localTools } from "../mcp.ts";
import type { Fixture } from "./capture.ts";

export type Representation = "full" | "historical" | "recoverable";
export type Question = "opening" | "detail" | "control";
export type Branch = Exclude<Question, "opening">;
export type OmissionCondition = { representation: Representation; order: Branch[] };
export type OmissionTrial = {
  kind: "omission";
  cond: OmissionCondition;
  hash: string;
  trace: Trace;
  branches: Record<Branch, Trace>;
};
const rubric =
  ' Return only {"value":"...","quote":"..."} using one exact, contiguous quote of at most 24 words from this record to substantiate the answer. If it cannot be established from the available evidence, return {"value":null,"quote":null}. Do not use outside knowledge.';
export const questions = {
  opening:
    "Review this saved search observation for the official Python 3.12.11 release page. What release date does the page give for 3.12.11? Use YYYY-MM-DD. Include the release date label in the quote.",
  detail:
    "Our builder needs binary installers. Which Python 3.12 version does this page identify as the last full bugfix release with binary installers? Give the dotted version only. Quote the sentence that identifies it.",
  control:
    "Our maintainer wants to follow the update notice. Which version does this page say superseded 3.12.11? Give the dotted version only. Quote the part that identifies it as the superseding release.",
};
const ask = (q: Question): Input => ({ role: "user", content: questions[q] + rubric });
const catalogue = (arm: Representation) =>
  arm === "recoverable"
    ? [
        tool(
          "open_original",
          "Read the complete underlying JSON response for the saved search observation, including the original per-result page text.",
          {},
        ),
      ]
    : [];
const setup = (input: Input[], model: Model, arm: Representation): Setup => ({
  input,
  model,
  instructions,
  tools: catalogue(arm),
  maxBytes: 24576,
});
const opening = (f: Fixture, arm: Representation): Input[] => [
  ask("opening"),
  ...pair({
    name: "saved_search",
    args: {},
    callId: "call_saved",
    output: arm === "full" ? f.full : f.compact,
    error: false,
    ms: 0,
  }),
];
const source = (f: Fixture) => ({ output: f.full, error: false });

export async function omissionTrial(
  cond: OmissionCondition,
  model: Model,
  infer: Infer,
  f: Fixture,
): Promise<OmissionTrial> {
  const { representation: arm } = cond;
  async function phase(input: Input[]) {
    const tools = await localTools(catalogue(arm), () => source(f));
    try {
      return await runAgent(setup(input, model, arm), tools, infer);
    } finally {
      await tools.close();
    }
  }
  const trace = await phase(opening(f, arm));
  ensure(trace.status !== "invalid", "Invalid opening · " + trace.reason);
  const common = audit(trace);
  const branches = {} as Record<Branch, Trace>;
  for (const q of cond.order) {
    // Fixed continuation budget per branch. A missed opening is never filtered.
    // No state is shared between the siblings, including additional tool results.
    branches[q] = await phase([...common, ask(q)]);
    ensure(branches[q].status !== "invalid", "Invalid continuation · " + branches[q].reason);
  }
  return { kind: "omission", hash: f.hash, trace, cond, branches };
}

export function checkOmission(trial: OmissionTrial, f: Fixture) {
  const { representation: arm } = trial.cond;
  ensure(
    trial.hash === f.hash && ["full", "historical", "recoverable"].includes(arm),
    "Invalid representation",
  );
  ensure([...trial.cond.order].sort().join() === "control,detail", "Incorrect branch assignment");
  const review = (t: Trace, expected: Input[]) => {
    ensure(
      t.status !== "invalid" &&
        t.instructions === instructions &&
        t.model === trial.trace.model &&
        !t.followup &&
        digest(t.tools) === digest(catalogue(arm)) &&
        t.maxBytes === 24576 &&
        digest(t.input) === digest(expected),
      "Incorrect fork, monolithic input or setup",
    );
    for (const a of actions(t).filter((a) => !a.rejected))
      ensure(
        arm === "recoverable" && a.name === "open_original" && !a.error && a.output === f.full,
        "Unexpected evidence path",
      );
    return audit(t);
  };
  const common = review(trial.trace, opening(f, arm));
  for (const q of trial.cond.order) review(trial.branches[q], [...common, ask(q)]);
}

export function phaseAnswer(t: Trace) {
  return {
    text: submissions(t)[0]?.text ?? "",
    reads: actions(t).filter((a) => !a.error && a.name === "open_original").length,
    status: t.status,
    reason: t.reason,
  };
}
