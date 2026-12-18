import { record } from "../core.ts";
import { grade } from "./grade.ts";
import type { Result } from "./record.ts";
import type { Task } from "./tasks.ts";
import { parse } from "./trial.ts";
import { cutoffs } from "./fresh.ts";

// Post hoc, task-specific recipes. Inputs are the ungraded submitted values.
// Only constants given in the public questions enter the computations.
function day(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const d = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== value) return;
  return d.getTime() / 86400000;
}
function integer(v: unknown) {
  if (typeof v !== "string" || !/^-?\d+$/.test(v)) return;
  return BigInt(v);
}
function difference(later: unknown, earlier: unknown) {
  const tenths = (v: unknown) =>
    typeof v === "string" && /^-?\d+\.\d$/.test(v) ? BigInt(v.replace(".", "")) : undefined;
  const a = tenths(later),
    b = tenths(earlier);
  if (a === undefined || b === undefined) return;
  const delta = a - b,
    magnitude = delta < 0n ? -delta : delta;
  return (delta < 0n ? "-" : "") + magnitude / 10n + "." + (magnitude % 10n);
}
export function derive(task: Task, v: Record<string, unknown>): string | undefined {
  switch (task) {
    case "node22":
    case "node24": {
      if (v.first_status === "LTS") return task === "node22" ? "22.9.0" : "24.9.0";
      if (v.first_status === "Current" && v.status === "LTS")
        return task === "node22" ? "22.12.0" : "24.11.0";
      break;
    }
    case "python39":
    case "python312": {
      const begin = day(v.last_date),
        end = day(v.shipped);
      if (begin !== undefined && end !== undefined) return String(end - begin);
      break;
    }
    case "repair": {
      const begin = day(v.shipped),
        end = day(v.fixed_on);
      if (begin !== undefined && end !== undefined) return String(end - begin);
      break;
    }
    case "runtime": {
      if (v.october_status === "LTS") return "22.10.0";
      if (v.october_status === "Current" && v.status === "LTS") return "22.11.0";
      break;
    }
    case "sqlite43":
    case "sqlite49":
    case "registry": {
      const dates = [v.date_a, v.date_b, v.date_c].map(day);
      if (dates.every((d) => d !== undefined)) {
        const cutoff = day(task === "registry" ? "2024-09-30" : cutoffs[task].through)!;
        const versions =
          task === "registry"
            ? ["3.46.0", "3.46.1", "3.47.0"]
            : dates.map((_, i) => cutoffs[task].branch + "." + i);
        return versions.filter((_, i) => dates[i] <= cutoff).join(",");
      }
      break;
    }
    case "twins": {
      const a = day(v.ten_date),
        b = day(v.eleven_date);
      if (a !== undefined && b !== undefined) return a === b ? "same" : "different";
      break;
    }
    case "ballot": {
      const a = integer(v.sep_cut),
        b = integer(v.nov_cut);
      if (a !== undefined && b !== undefined && a >= 0n && b >= 0n) return String(a + b);
      break;
    }
    case "revision": {
      const a = integer(v.june_initial),
        b = integer(v.june_revised);
      if (a !== undefined && b !== undefined) return String(b - a);
      break;
    }
    case "employment":
      return difference(v.december, v.august);
    case "prices":
    case "gap":
      return difference(v.november, v.september);
    case "vintage":
      return difference(v.third, v.advance);
  }
}
export function recompute({ job, label, entry: e, verdict: g }: Result) {
  const values: Record<string, unknown> = {};
  for (const stage of e.packet.stages) {
    const answer = parse(stage.answer);
    for (const name of Object.keys(stage.claims)) {
      const c = answer[name];
      if (record(c)) values[name] = c.value;
    }
  }
  const submitted = parse(e.packet.stages[1].answer);
  const original = submitted.decision;
  const computed = typeof original === "string" ? derive(job.task, values) : undefined;
  let after = g;
  if (computed !== undefined && computed !== original) {
    const packet = structuredClone(e.packet);
    packet.stages[1].answer = JSON.stringify({ ...submitted, decision: computed });
    after = grade(job, label, packet);
  }
  return { computed, original, after };
}
