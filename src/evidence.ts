import { actions, instructions, usage, type Trace } from "./agent.ts";
import { inferenceCost, type Model } from "./budget.ts";
import { bytes, digest, ensure, record } from "./core.ts";
import { evaluate } from "./evaluate.ts";
import { type Exchange } from "./live/gateway.ts";
import { projectLive, scorePacket, type Packet } from "./live/grade.ts";
import { node, python, installers } from "./live/tasks.ts";
import { checkPlan, verifyLocal, type Manifest } from "./local.ts";
import { projectOmission, scoreOmission, type OmissionPacket } from "./omission/grade.ts";
import type { Question } from "./omission/trial.ts";
import type { Job } from "./plan.ts";
import { freeze, menu, resume } from "./recovery/workspace.ts";
import { type RecoveryTrial } from "./recovery/trial.ts";
import { scoreReference, projectReference, type ReferencePacket } from "./references.ts";

const official = new Set([node, python, installers].map((u) => u.replace(/\/$/, "")));
const pageSummary = (e: Exchange) => {
  const { response, ...metadata } = e;
  const results = record(response) && Array.isArray(response.results) ? response.results : [];
  return {
    ...metadata,
    responseHash: digest(response),
    hits: results.map((row) => {
      const url =
        typeof row.url === "string" && official.has(row.url.replace(/\/$/, "")) ? row.url : undefined;
      return { hash: digest(row), url };
    }),
  };
};
function metering(t: Trace) {
  return {
    usage: usage(t.turns),
    ms: t.ms,
    policy: digest([t.instructions, t.tools]),
    toolBytes: bytes(JSON.stringify(t.tools)),
    inputHash: digest(t.input),
    turns: t.turns.map(({ requestHash, responseHash, usage, ms, actions }) => ({
      requestHash,
      responseHash,
      usage,
      ms,
      actions: actions.map((a) => ({
        name: a.name,
        rejected: a.rejected,
        ms: a.ms,
        error: a.error,
        bytes: bytes(a.output),
        truncated: a.output.endsWith("[output truncated by host]"),
        hash: digest(a.output),
        args: a.args,
      })),
    })),
  };
}
type Meters = ReturnType<typeof metering>;
type Page = ReturnType<typeof pageSummary>;

export type Proof =
  | { kind: "citations"; packet: ReferencePacket; meters: Meters }
  | { kind: "recovery"; run: Pick<Trace, "turns" | "ms" | "status" | "reason"> }
  | {
      kind: "live";
      packet: Packet;
      meters: Meters;
      startupMs: number;
      pages: Page[];
      spans: { exchanges: [number, number]; wire: [number, number] }[];
      replies: { hash: string; bytes: number }[];
    }
  | { kind: "omission"; packet: OmissionPacket; meters: Record<Question, Meters> };
export type Example = {
  id: string;
  started: string;
  rawHash: string;
  originalGradeHash: string;
  gradeHash: string;
  charge: number;
  proof: Proof;
};
export type Batch = {
  format: 1;
  label: string;
  manifest: Manifest;
  charge: number;
  finish: string;
  examples: Example[];
};

export function projectBatch(label: string, root = "runs"): Batch {
  const { m, rows, complete, f } = verifyLocal(label, root);
  const examples: Example[] = rows.map(({ raw, charge, grade, original }) => {
    const { trial: t, job, hash, started } = raw;
    let proof: Proof;
    if (t.kind === "recovery") {
      const { turns, ms, status, reason } = t.trace;
      proof = { kind: "recovery", run: { turns, ms, status, reason } };
    } else if (t.kind === "citations") {
      proof = { kind: "citations", packet: projectReference(t), meters: metering(t.trace) };
    } else if (t.kind === "live") {
      proof = {
        kind: "live",
        packet: projectLive(t),
        meters: metering(t.trace),
        startupMs: t.startupMs,
        pages: t.exchanges.map(pageSummary),
        spans: t.spans,
        replies: t.wire.map(({ reply }) => {
          ensure(record(reply) && Array.isArray(reply.content), "Missing reply");
          const s = reply.content.map((r) => r.text).join("\n");
          return { bytes: bytes(s), hash: digest(s) };
        }),
      };
    } else {
      ensure(f, "Missing original");
      proof = {
        kind: "omission",
        packet: projectOmission(t, f),
        meters: {
          opening: metering(t.trace),
          detail: metering(t.branches.detail),
          control: metering(t.branches.control),
        },
      };
    }
    return {
      id: job.id,
      started,
      rawHash: hash,
      originalGradeHash: digest(original),
      gradeHash: digest(grade),
      charge,
      proof,
    };
  });
  const batch: Batch = {
    format: 1,
    label,
    manifest: m,
    charge: complete.charge,
    finish: complete.finish,
    examples,
  };
  verifyBatch(batch);
  return batch;
}

function rebuild(job: Job, e: Example): RecoveryTrial {
  ensure(job.kind === "recovery" && e.proof.kind === "recovery", "Invalid synthetic example");
  const { cond, model } = job;
  const opening = freeze(cond);
  const trace: Trace = {
    model,
    instructions,
    input: resume(cond, opening),
    tools: menu(cond.variant, cond.cue),
    maxBytes: 4096,
    ...e.proof.run,
  };
  const t: RecoveryTrial = { kind: "recovery", cond, opening, trace };
  ensure(digest(t) === e.rawHash, "Rebuilt trace mismatch");
  return t;
}
function price(model: Model, m: Meters) {
  const total = m.turns.reduce((s, t) => s + inferenceCost(model, t.usage), 0);
  ensure(total === inferenceCost(model, m.usage), "Invalid usage total");
  return total;
}
function checkMatches(t: Extract<Proof, { kind: "live" }>) {
  const calls = t.meters.turns.flatMap((x) => x.actions);
  ensure(t.spans.length === calls.length, "Missing actions");
  for (const stage of t.packet.stages) {
    ensure(stage.end <= calls.length, "Bad answer boundary");
    for (const items of [...Object.values(stage.evidence), ...Object.values(stage.available)])
      for (const { exchange, source, server, display } of items) {
        const action = t.spans.findIndex((s) => s.exchanges[0] <= exchange && exchange < s.exchanges[1]);
        ensure(
          action >= 0 &&
            action < stage.end &&
            t.pages[exchange]?.hits[source.index]?.hash === source.hash,
          "Source hash mismatch",
        );
        if (server)
          ensure(
            server.index === action && t.replies[t.spans[action].wire[0]]?.hash === server.hash,
            "Reply hash mismatch",
          );
        if (display)
          ensure(
            display.index >= action &&
              display.index < stage.end &&
              !calls[display.index].error &&
              calls[display.index].hash === display.hash,
            "Display hash mismatch",
          );
      }
  }
}
export function verifyExample(job: Job, e: Example, edition: 1 | 2) {
  const t = e.proof;
  ensure(e.id === job.id && e.charge <= job.cap, "Trial budget or ID mismatch");
  if (t.kind === "recovery") {
    const trial = rebuild(job, e);
    const grade = evaluate(e.id, trial, undefined, 2).grade;
    const original = edition === 2 ? grade : evaluate(e.id, trial, undefined, edition).grade;
    ensure(
      digest(grade) === e.gradeHash && digest(original) === e.originalGradeHash,
      "Synthetic verdict mismatch",
    );
    const meters = metering(trial.trace);
    ensure(price(job.model, meters) === e.charge, "Synthetic charge mismatch");
    return { grade, original, meters, calls: actions(trial.trace).length };
  }
  if (t.kind === "citations") {
    ensure(job.kind === "citations" && job.cond.mode === t.packet.mode, "Wrong citation treatment");
    const grade = scoreReference(t.packet);
    ensure(
      digest(grade) === e.gradeHash && e.originalGradeHash === e.gradeHash,
      "Citation verdict mismatch",
    );
    ensure(price(job.model, t.meters) === e.charge, "Citation charge mismatch");
    return { grade, original: grade, meters: t.meters, calls: 0 };
  }
  if (t.kind === "live") {
    ensure(
      job.kind === "live" && t.packet.channel === job.cond.channel && t.packet.task === job.cond.task,
      "Wrong live condition",
    );
    checkMatches(t);
    const grade = scorePacket(t.packet);
    ensure(
      digest(grade) === e.gradeHash && e.originalGradeHash === e.gradeHash,
      "Live verdict mismatch",
    );
    ensure(
      price(job.model, t.meters) + t.pages.reduce((s, p) => s + p.cost, 0) === e.charge,
      "Live charge mismatch",
    );
    return { grade, original: grade, meters: t.meters, calls: t.spans.length };
  }
  ensure(
    job.kind === "omission" && job.cond.representation === t.packet.representation,
    "Wrong replay arm",
  );
  for (const q of ["opening", "control", "detail"] as const) {
    const calls = t.meters[q].turns.flatMap((x) => x.actions).filter((c) => !c.rejected);
    ensure(
      calls.length === t.packet.phases[q].reads &&
        calls.every((c) => !c.error && c.name === "open_original"),
      "Wrong recovery evidence",
    );
  }
  const grade = scoreOmission(t.packet);
  ensure(
    digest(grade) === e.gradeHash && e.originalGradeHash === e.gradeHash,
    "Omission verdict mismatch",
  );
  ensure(
    Object.values(t.meters).reduce((s, m) => s + price(job.model, m), 0) === e.charge,
    "Replay charge mismatch",
  );
  return {
    grade,
    original: grade,
    meters: t.meters.opening,
    calls: Object.values(grade.phases).reduce((s, p) => s + p.reads, 0),
  };
}
export function verifyBatch(b: Batch) {
  checkPlan(b.manifest);
  ensure(b.format === 1 && b.examples.length === b.manifest.jobs.length, "Incomplete batch");
  const rows = b.examples.map((e, i) => {
    const job = b.manifest.jobs[i];
    return { ...verifyExample(job, e, b.manifest.recoveryGrader ?? 1), job, e, label: b.label };
  });
  ensure(
    rows.reduce((n, r) => n + r.e.charge, 0) === b.charge && b.charge <= b.manifest.cap,
    "Batch sum mismatch",
  );
  return rows;
}
export type Scored = ReturnType<typeof verifyBatch>[number];
