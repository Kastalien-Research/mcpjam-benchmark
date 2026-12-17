import { inspector } from "./inspector.ts";
import { ensure } from "./core.ts";
import { scoreRecovery, type RecoveryTrial } from "./recovery/trial.ts";
import { scoreLive } from "./live/grade.ts";
import type { LiveTrial } from "./live/trial.ts";
import { projectOmission, scoreOmission, phases } from "./omission/grade.ts";
import type { OmissionTrial } from "./omission/trial.ts";
import type { Fixture } from "./omission/capture.ts";

import { projectReference, scoreReference, type ReferenceTrial } from "./references.ts";
export type Trial = RecoveryTrial | LiveTrial | OmissionTrial | ReferenceTrial;
export function traces(t: Trial) {
  return t.kind === "omission" ? [t.trace, ...t.cond.order.map((q) => t.branches[q])] : [t.trace];
}
export function evaluate(id: string, t: Trial, f?: Fixture, edition: 1 | 2 = 2) {
  if (t.kind === "omission") {
    ensure(f, "Missing frozen response");
    const grade = scoreOmission(projectOmission(t, f));
    const exports = phases.map((p) =>
      inspector(id + "-" + p, p === "opening" ? t.trace : t.branches[p], grade.phases[p]),
    );
    return { grade, exports };
  }
  const grade =
    t.kind === "recovery"
      ? scoreRecovery(t, edition)
      : t.kind === "citations"
        ? scoreReference(projectReference(t))
        : scoreLive(t);
  return { grade, exports: inspector(id, t.trace, grade) };
}
