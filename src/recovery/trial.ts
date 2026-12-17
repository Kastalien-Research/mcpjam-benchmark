import {
  actions,
  audit,
  instructions,
  runAgent,
  submissions,
  type Infer,
  type Trace,
} from "../agent.ts";
import { digest, ensure } from "../core.ts";
import { localTools } from "../mcp.ts";
import type { Model } from "../budget.ts";
import { freeze, menu, restore, resume, type Condition, type Opening } from "./workspace.ts";
import { gradeRecovery } from "./grade.ts";

export type RecoveryTrial = { kind: "recovery"; cond: Condition; opening: Opening; trace: Trace };
export async function recoveryTrial(
  cond: Condition,
  model: Model,
  infer: Infer,
): Promise<RecoveryTrial> {
  const opening = freeze(cond),
    w = restore(cond, opening);
  const tools = await localTools(menu(cond.variant, cond.cue), (call) => w.run(call));
  try {
    const trace = await runAgent(
      { model, instructions, input: resume(cond, opening), tools: tools.list, maxBytes: 4096 },
      tools,
      infer,
    );
    return { kind: "recovery", cond, opening, trace };
  } finally {
    await tools.close();
  }
}
export function scoreRecovery({ cond, opening, trace }: RecoveryTrial, edition: 1 | 2 = 2) {
  ensure(trace.status !== "invalid", "Invalid setup");
  ensure(
    trace.instructions === instructions &&
      !trace.followup &&
      trace.maxBytes === 4096 &&
      digest(menu(cond.variant, cond.cue)) === digest(trace.tools),
    "Wrong recovery policy",
  );
  audit(trace);
  const grade = gradeRecovery(
    cond,
    opening,
    trace.input,
    actions(trace),
    submissions(trace)[0]?.text ?? "",
    edition,
  );
  if (trace.status === "exhausted") {
    grade.pass = false;
    grade.issues.push("budget " + trace.reason);
  }
  return grade;
}
