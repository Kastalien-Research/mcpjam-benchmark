import { current, previous, liveCap, type Model } from "../budget.ts";
import { ensure, shuffled } from "../core.ts";
import type { Channel } from "../live/tasks.ts";
import { names, type Task, type Mode } from "./tasks.ts";

export type Job = {
  id: string;
  model: Model;
  channel: Channel;
  task: Task;
  mode: Mode;
  cap: number;
  contract?: 2;
  markdownEmphasis?: true;
  measured?: true;
  literalCopies?: true;
};
export const modes: Mode[] = ["plain", "marked", "point"];
const paths: Channel[] = ["api", "mcp"];
export function plan(suite: string, round: number, seed: string) {
  ensure(Number.isInteger(round) && round >= 1 && round <= 3, "Use --round 1, 2 or 3");
  const split = shuffled(names, seed + "-tasks");
  // Matched tasks stay together. The two halves are accounting boundaries.
  const halves: Record<string, Task[]> = {
    smoke: ["repair", "revision"],
    clear: ["repair", "revision"],
    small: ["repair", "gap", "ballot", "registry"],
    first: split.slice(0, 4),
    second: split.slice(4),
    earlier1: split.slice(0, 4),
    earlier2: split.slice(4),
  };
  ensure(
    Object.hasOwn(halves, suite),
    "Choose smoke, clear, small, first, second, earlier1 or earlier2",
  );
  const model = suite.startsWith("earlier") ? previous : current;
  const jobs: Job[] = [];
  for (const task of shuffled(halves[suite], seed + "-" + round)) {
    const order = shuffled(paths, seed + "-" + task + "-" + round);
    const base = shuffled(modes, seed + "-" + task);
    // Rotate formats through all three within-path positions over the blocks.
    // Alternate the channels after each job to limit exposure to live drift.
    for (let k = 0; k < 3; k++)
      for (const channel of order) {
        const mode = base[(k + round - 1 + paths.indexOf(channel)) % 3];
        jobs.push({
          id: task + "-" + channel + "-" + mode,
          task,
          channel,
          mode,
          model,
          cap: liveCap(model),
          ...(suite !== "smoke" && mode === "point" ? { contract: 2 as const } : {}),
        });
      }
  }
  return jobs;
}
