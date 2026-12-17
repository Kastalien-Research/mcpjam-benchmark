import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { ensure, record, save, shuffled } from "../core.ts";
import { isLabel } from "../local.ts";
import { replayArchive } from "./archive.ts";
import type { Result } from "./record.ts";
import { jobCase, names } from "./tasks.ts";
import { parse } from "./trial.ts";

// Show only what the recipient can see. No required witnesses, later evidence,
// corrected values, task keys from the evaluator, or guesses about omissions.
function delivery({ job, entry: e }: Result) {
  const task = jobCase(job.task);
  return e.packet.stages.map((stage, i) => {
    const brief = i ? task.followup : task.opening;
    const answer = parse(stage.answer);
    const fields = Object.keys(brief.facts).map((name) => {
      const c = answer[name];
      if (!record(c)) return { name, missing: true };
      const value = c.value;
      if (job.mode === "point" && typeof c.ref === "string") {
        const row = stage.claims[name].selected;
        return row ? { name, value, url: row.url, quote: row.quote } : { name, value };
      }
      if (typeof c.url === "string" && typeof c.quote === "string")
        return { name, value, url: c.url, quote: c.quote };
      return { name, value };
    });
    return { request: brief.ask, fields, ...(i ? { decision: answer.decision } : {}) };
  });
}

// Assign opposite sides on exactly half of the tasks, irrespective of outcome.
export function review(rows: Result[], within: string, round: number, seed: string) {
  ensure(["api", "mcp", "plain", "point", "marked"].includes(within), "Choose a path or format");
  ensure(isLabel(seed) && [1, 2, 3].includes(round), "Invalid review seed or round");
  const paths = within !== "api" && within !== "mcp";
  const order = shuffled(names, seed + "-order"),
    swap = new Set(shuffled(names, seed + "-side").slice(0, names.length / 2));
  return order.map((task, i) => {
    const arms = (paths ? ["api", "mcp"] : ["plain", "point"]).map((value) => {
      const matches = rows.filter(
        ({ job }) =>
          job.task === task &&
          (paths
            ? job.mode === within && job.channel === value
            : job.channel === within && job.mode === value),
      );
      ensure(matches.length === 1, "Review requires one complete primary round");
      return matches[0];
    });
    if (swap.has(task)) arms.reverse();
    const [a, b] = arms;
    ensure(a.label === b.label && a.job.model === b.job.model, "Unmatched review pair");
    const id = String(i + 1).padStart(2, "0");
    return {
      id,
      A: delivery(a),
      B: delivery(b),
      key: { id, A: a.label + "/" + a.job.id, B: b.label + "/" + b.job.id },
    };
  });
}

function main() {
  const { values: v } = parseArgs({
    options: {
      within: { type: "string", default: "mcp" },
      round: { type: "string", default: "1" },
      label: { type: "string" },
      seed: { type: "string", default: randomUUID() },
      dir: { type: "string", default: "evidence/passages" },
    },
  });
  ensure(v.label && isLabel(v.label), "Use a new --label for a review");
  const { batches, rows } = replayArchive(v.dir);
  const round = Number(v.round);
  const labels = batches
    .map((b) => b.manifest.design)
    .filter((d) => ["first", "second"].includes(d.suite) && d.round === round)
    .map((d) => d.label);
  const pairs = review(
    rows.filter((r) => labels.includes(r.label)),
    v.within,
    round,
    v.seed,
  );
  const parent = join(".local", "reviews"),
    dest = join(parent, v.label);
  mkdirSync(parent, { recursive: true, mode: 0o700 });
  mkdirSync(dest, { mode: 0o700 });
  for (const side of ["A", "B"] as const) {
    mkdirSync(join(dest, side), { mode: 0o700 });
    for (const p of pairs) save(join(dest, side, p.id + ".json"), p[side]);
  }
  writeFileSync(
    join(dest, "choices.csv"),
    "pair,choice,reason\n" + pairs.map((p) => p.id + ",,\n").join(""),
    { flag: "wx", mode: 0o600 },
  );
  save(join(dest, "private-key.json"), {
    within: v.within,
    round,
    seed: v.seed,
    pairs: pairs.map((p) => p.key),
  });
  console.log(
    dest +
      " · " +
      pairs.length +
      " pairs. Choose A, B, indifferent or insufficient information before opening the key.",
  );
}

if (import.meta.main) {
  try {
    main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : "Review failed");
    process.exitCode = 1;
  }
}
