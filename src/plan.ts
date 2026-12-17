import { current, inferenceCap, type Model } from "./budget.ts";
import { ensure, shuffled } from "./core.ts";
import { families, type Family } from "./recovery/cases.ts";
import type { Condition, History, Variant } from "./recovery/workspace.ts";

export type Job = { kind: "recovery"; id: string; cond: Condition; model: Model; cap: number };
export function plan(suite: string, seed: string): Job[] {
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
    case "smoke":
      add("lumen", ["A0"], ["B0"]);
      break;
    case "lumen":
      add("lumen", ["A0", "A3"], ["B0", "B1"]);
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
