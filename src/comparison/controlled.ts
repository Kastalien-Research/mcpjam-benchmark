import { parseArgs } from "node:util";
import { digest, ensure, read, save } from "../core.ts";
import { money } from "../budget.ts";
import { reservation } from "../terra/model.ts";
import { captures, paid, provenance, room, stop } from "./batch.ts";
import { recoveryPlan, runRecovery, recoveryPacket, recoveryScore } from "./recovery.ts";
import {
  modes,
  render,
  omissionPlan,
  probePacket,
  runProbe,
  probeScore,
  type Rendering,
} from "./omission.ts";
import type { Event } from "./engine.ts";

export const suites = ["audit1", "repeatable", "oneshot", "audit2"] as const;
export type Suite = (typeof suites)[number];
export function plan(suite: Suite) {
  ensure(suites.includes(suite), "Choose audit1, repeatable, oneshot or audit2");
  return suite === "repeatable" || suite === "oneshot"
    ? recoveryPlan(suite === "oneshot")
    : omissionPlan(suite === "audit1" ? 1 : 2);
}
type Private = { events: Event[]; rendering?: Rendering };
async function run(suite: Suite, label: string, project?: string) {
  const cache = new Map<string, Rendering>();
  const jobs = Array.from<ReturnType<typeof plan>[number]>(plan(suite));
  if (suite === "audit1" || suite === "audit2")
    for (const mode of modes) cache.set(mode, await render(mode, suite === "audit1" ? 1 : 2));
  await paid(label, jobs, project, async (job, _i, infer, _budget, log) => {
    if ("mode" in job) {
      const rendering = cache.get(job.mode)!;
      const events = await runProbe(job, rendering, infer, log);
      const verdict = probeScore(probePacket(job, rendering, events), rendering);
      return { data: { events, rendering }, charged: verdict.inference };
    }
    const events = await runRecovery(job, infer, log);
    const verdict = recoveryScore(recoveryPacket(job, events));
    return { data: { events }, charged: verdict.inference };
  });
}
export function exportControlled(suite: Suite, label: string) {
  const jobs = plan(suite),
    { rows, ...batch } = captures<Private>(label, jobs);
  const renderings: Rendering[] = [];
  const packets = rows.map(({ events, rendering }, i) => {
    const job = jobs[i];
    if ("mode" in job) {
      ensure(rendering, "Missing package");
      const saved = renderings.find((r) => r.mode === job.mode);
      if (!saved) renderings.push(rendering);
      else ensure(digest(saved) === digest(rendering), "Different backend between arms");
      return probePacket(job, rendering, events);
    }
    return recoveryPacket(job, events);
  });
  const report = { ...batch, ...provenance(), suite, renderings, packets };
  return { ...report, seal: digest(report) };
}
export type Controlled = ReturnType<typeof exportControlled>;
export function replayControlled(data: Controlled) {
  const { seal, ...report } = data;
  const jobs = plan(data.suite);
  const audit = data.suite.startsWith("audit");
  ensure(
    seal === digest(report) &&
      data.packets.length === jobs.length &&
      data.renderings.length === (audit ? modes.length : 0),
    "Changed evidence or count",
  );
  for (const [k, v] of Object.entries(provenance()))
    ensure(digest(data[k as keyof Controlled]) === digest(v), "Wrong version");
  const results = data.packets.map((packet, i) => {
    const assigned = jobs[i];
    if ("job" in packet) {
      ensure(digest(packet.job) === digest(assigned), "Wrong audit assignment");
      const r = data.renderings.find((r) => r.mode === packet.job.mode);
      ensure(r, "Missing MCP response");
      return { job: packet.job, score: probeScore(packet, r) };
    }
    ensure(digest(packet.cond) === digest(assigned), "Wrong recovery assignment");
    return { job: packet.cond, score: recoveryScore(packet) };
  });
  ensure(results.reduce((s, r) => s + r.score.inference, 0) === data.charge, "Inference cost mismatch");
  return results;
}
if (import.meta.main) {
  const { values: v, positionals: pos } = parseArgs({
    allowPositionals: true,
    options: {
      label: { type: "string" },
      project: { type: "string" },
      live: { type: "boolean" },
      out: { type: "string" },
    },
  });
  const [op, name] = pos;
  try {
    if (op === "check") {
      for (const s of suites) {
        const data = read<Controlled>("evidence/comparison/" + s + ".json");
        ensure(data.suite === s, "Wrong suite");
        console.log(s, replayControlled(data).length, "controlled trials", money(data.charge));
        if (pos[1] === "packages")
          for (const r of data.renderings)
            ensure(digest(r) === digest(await render(r.mode, r.round)), "Package output changed");
      }
    } else {
      const suite = name as Suite;
      const jobs = plan(suite);
      if (op === "plan")
        console.log(jobs, "headroom", money(room("runs")), "reservation", money(reservation));
      else {
        ensure(v.label && (op === "run" || op === "export"), "Choose plan, run or export");
        if (op === "run") {
          ensure(v.live, "Running the model costs money. Supply --live");
          await run(suite, v.label, v.project);
        }
        const data = exportControlled(suite, v.label);
        const results = replayControlled(data);
        if (v.out) save(v.out, data);
        console.log(suite, results.length, "verified", money(data.charge));
      }
    }
  } catch (e) {
    stop(e);
  }
}
