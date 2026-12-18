import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { actions, visible } from "../agent.ts";
import { bytes, digest, ensure, read, record } from "../core.ts";
import { delivered } from "../passages/delivery.ts";
import { findWitness, matchingText } from "../passages/grade.ts";
import { maxDisplay } from "../passages/index.ts";
import type { Result, Raw } from "../passages/record.ts";
import { jobCase } from "../passages/tasks.ts";
import { auditWorkflow } from "../passages/trial.ts";
import type { Observation } from "./metrics.ts";
import { paired, study } from "./study.ts";

// Preserve values, field names, item order and payload length. Move only
// location fields and their metadata container ahead of possible long text.
export function sourcesFirst(response: unknown) {
  const text = JSON.stringify(response, (_, v: unknown) => {
    if (!record(v)) return v;
    const keys = ["url", "sourceURL", "metadata"].filter((k) => Object.hasOwn(v, k));
    return keys.length ? { ...Object.fromEntries(keys.map((k) => [k, v[k]])), ...v } : v;
  });
  ensure(
    isDeepStrictEqual(JSON.parse(text), response) && bytes(text) === bytes(JSON.stringify(response)),
    "Field order changed the data",
  );
  return text;
}

const eligible = (r: Observation) => ["main", "fresh", "measured-control"].includes(r.cohort);
export function compareOrder(rows: Result[], obs: Observation[]) {
  return rows.flatMap(({ job, entry, label }, i) => {
    if (!eligible(obs[i]) || job.channel !== "api") return [];
    const { trial } = read<Raw>(join("runs", label, job.id + ".json"));
    ensure(digest(trial) === entry.rawHash, "Changed API example");
    const { views } = auditWorkflow(job, label, trial, study(paired(job)));
    const calls = actions(trial.trace);
    const spans = trial.spans.filter((_, n) => !calls[n].rejected);
    const deadline = delivered(entry).end;
    const task = jobCase(job.task),
      facts = Object.entries({ ...task.opening.facts, ...task.followup.facts });
    return views.flatMap((v, n) => {
      const [start, end] = spans[n].exchanges;
      if (start + 1 !== end || v.error || n >= deadline) return [];
      const e = trial.exchanges[start];
      if (e.status !== 200) return [];
      const original = JSON.stringify(e.response);
      if (v.clean !== visible(original, maxDisplay)) return [];
      const revised = visible(sourcesFirst(e.response), maxDisplay);
      const sample = (clean: string) =>
        facts.flatMap(([name, f]) => {
          const w = findWitness([{ ...v, clean }], f.url, f.anchor, matchingText(job));
          return w?.display === 0 ? [name] : [];
        });
      return [
        {
          raw: entry.rawHash,
          frame: n,
          exchange: start,
          originalHash: digest(v.clean),
          revisedHash: digest(revised),
          before: sample(v.clean),
          after: sample(revised),
        },
      ];
    });
  });
}
export type Order = ReturnType<typeof compareOrder>;
export function verifyOrder(rows: Result[], obs: Observation[], order: Order) {
  const index = new Map(rows.map((r, i) => [r.entry.rawHash, { ...r, group: obs[i] }]));
  const seen = new Set<string>();
  return order.map((r) => {
    const src = index.get(r.raw),
      key = [r.raw, r.frame].join("/");
    ensure(
      src && eligible(src.group) && src.job.channel === "api" && !seen.has(key),
      "Unmatched API action",
    );
    seen.add(key);
    const { entry: e, label, job } = src;
    const a = e.turns.flatMap((t) => t.actions),
      call = e.spans.filter((_, i) => !a[i].skip)[r.frame];
    const receipt = e.pages[r.exchange];
    ensure(
      r.frame < delivered(e).end &&
        call?.exchanges[0] === r.exchange &&
        call.exchanges[1] === r.exchange + 1 &&
        receipt.status === 200 &&
        !e.frames[r.frame].error &&
        e.frames[r.frame].displayHash === r.originalHash &&
        /^[a-f0-9]{64}$/.test(r.revisedHash) &&
        [r.before, r.after].every(
          (g) =>
            new Set(g).size === g.length &&
            g.every((k) => e.packet.stages.some((stage) => Object.hasOwn(stage.claims, k))),
        ),
      "Changed display test",
    );
    return {
      label,
      trial: job.id,
      provider: src.group.provider,
      frame: r.frame + 1,
      exchange: r.exchange + 1,
      bytes: receipt.info!.bytes,
      before: r.before.join(" "),
      after: r.after.join(" "),
      gained: r.after.filter((k) => !r.before.includes(k)).length,
      lost: r.before.filter((k) => !r.after.includes(k)).length,
      originalHash: r.originalHash,
      revisedHash: r.revisedHash,
    };
  });
}
