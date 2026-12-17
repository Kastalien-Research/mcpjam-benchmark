import { current, previous, liveCap, inferenceCap, type Model } from "./budget.ts";
import type { LiveCondition } from "./live/tasks.ts";
import type { ReferenceCondition } from "./references.ts";
import type { Branch, OmissionCondition } from "./omission/trial.ts";
import { ensure, shuffled } from "./core.ts";
import { families, type Family } from "./recovery/cases.ts";
import type { Condition, History, Variant } from "./recovery/workspace.ts";

export type Job = { id: string; model: Model; cap: number } & (
  | { kind: "recovery"; cond: Condition }
  | { kind: "live"; cond: LiveCondition }
  | { kind: "omission"; cond: OmissionCondition }
  | { kind: "citations"; cond: ReferenceCondition }
);
export function plan(suite: string, seed: string): Job[] {
  if (suite === "quick") return [...plan("live", seed), ...plan("lumen", seed)];
  if (suite === "pilot") return [...plan("live", seed), ...plan("recovery", seed)];
  if (suite === "validation")
    return [...plan("generations", seed), ...plan("recovery", seed), ...plan("omission", seed)];
  const jobs: Job[] = [];
  const add = (
    family: Family,
    arms: Variant[],
    histories: History[],
    transient = false,
    cut: 2 | 4 = 4,
  ) => {
    const cells = arms.flatMap((variant) =>
      histories.map((history) => ({ variant, history, family, cut, transient })),
    );
    for (const cond of shuffled(cells, seed + family))
      jobs.push({
        kind: "recovery",
        id: [family, cond.variant, cond.history].join("-"),
        cond,
        model: current,
        cap: inferenceCap(current),
      });
  };
  switch (suite) {
    case "citations":
      for (const origin of ["api", "mcp"] as const) {
        const arms = ([current, previous] as const).flatMap((model) =>
          (["copy", "reference"] as const).map((mode) => ({ model, mode }) as const),
        );
        for (const { model, mode } of shuffled(arms, seed + origin))
          jobs.push({
            kind: "citations",
            id: origin + "-" + mode + "-" + (model === current ? "new" : "old"),
            cond: { origin, mode },
            model,
            cap: inferenceCap(model),
          });
      }
      break;
    case "omission": {
      const arms = ([current, previous] as const).flatMap((model) =>
        (["historical", "full", "recoverable"] as const).map(
          (representation) => ({ representation, model }) as const,
        ),
      );
      for (const { model, representation } of shuffled(arms, seed)) {
        const id = representation + "-" + (model === current ? "new" : "old");
        const order = shuffled<Branch>(["detail", "control"], seed + id);
        jobs.push({
          kind: "omission",
          id,
          model,
          cond: { representation, order },
          cap: 3 * inferenceCap(model),
        });
      }
      break;
    }
    case "api-guide":
      for (const task of ["node", "python"] as const) {
        for (const guide of shuffled([true, false], seed + task)) {
          jobs.push({
            kind: "live",
            id: task + "-" + (guide ? "guide" : "plain"),
            model: previous,
            cap: liveCap(previous),
            cond: { task, channel: "api", guide },
          });
        }
      }
      break;
    case "live":
    case "earlier":
    case "generations": {
      const models: Model[] =
        suite === "live" ? [current] : suite === "earlier" ? [previous] : [previous, current];
      for (const task of ["node", "python"] as const) {
        const arms = models.flatMap((model) =>
          (["api", "mcp"] as const).map((channel) => ({ channel, model }) as const),
        );
        for (const { channel, model } of shuffled(arms, seed + task))
          jobs.push({
            id: [task, channel, model === current ? "new" : "old"].join("-"),
            kind: "live",
            cond: { task, channel },
            model,
            cap: liveCap(model),
          });
      }
      break;
    }
    case "smoke":
      add("lumen", ["A0"], ["B0"]);
      break;
    case "lumen":
      add("lumen", ["A0", "A3"], ["B0", "B1"]);
      break;
    case "discovery":
    case "one-shot":
      for (const family of families) {
        const cells = [false, true].flatMap((cue) =>
          (["B0", "B1"] as const).map((history) => ({ cue, history }) as const),
        );
        for (const { cue, history } of shuffled(cells, seed + family)) {
          const cond: Condition = {
            variant: "A3",
            history,
            family,
            cut: 4,
            transient: suite === "one-shot",
            cue,
          };
          jobs.push({
            kind: "recovery",
            id: [family, cue ? "cue" : "plain", history].join("-"),
            cond,
            model: current,
            cap: inferenceCap(current),
          });
        }
      }
      break;
    case "recovery":
    case "expand":
    case "transient":
      for (const family of families)
        if (suite !== "expand" || family !== "lumen")
          add(family, ["A0", "A3"], ["B0", "B1"], suite === "transient");
      break;
    default:
      ensure(false, "Unknown suite");
  }
  return jobs;
}
