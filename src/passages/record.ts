import { actions, usage } from "../agent.ts";
import { inferenceCost, limits, requestsPerTrial, searchCap, type Bill } from "../budget.ts";
import { bytes, digest, ensure, record } from "../core.ts";
import { inspector } from "../inspector.ts";
import { price } from "../live/gateway.ts";
import { archivePages } from "./sources.ts";
import { grade, project, type Grade } from "./grade.ts";
import { maxDisplay } from "./index.ts";
import type { Job } from "./plan.ts";
import { type Workflow } from "./trial.ts";

export type Raw = { job: Job; started: string; trial: Workflow; bills: Bill[]; hash: string };
// Full private trials can reconstruct the compact evidence and the original SDK export.
// No raw pages, search queries, JS programs or request identifiers in the projection.
export function summarizeRaw(raw: Raw, label: string) {
  const { job, trial: t } = raw;
  ensure(raw.hash === digest(t), "Changed workflow trace");
  const { views, packet } = project(job, label, t);
  const scored = grade(job, label, packet);
  const sdk = inspector(job.id, t.trace, scored);
  const { trace } = t;
  const pages = t.exchanges.map((e) => {
    if (e.basis === "reserved")
      ensure(
        [400, 422].includes(e.status) && e.cost === price(e.path, e.body, archivePages) && e.cost > 0,
        "Unexpected pending service operation",
      );
    const results = record(e.response) && Array.isArray(e.response.results) ? e.response.results : [];
    return {
      request: digest([e.path, e.body]),
      hits: results.map(digest),
      basis: e.basis,
      cost: e.cost,
      status: e.status,
      ms: e.ms,
    };
  });
  const frames = views.map((v, i) => {
    const f = t.frames[i];
    return {
      micros: f.micros,
      native: bytes(f.native),
      display: bytes(v.text),
      displayHash: digest(v.text),
      error: f.error,
      overhead: v.overhead,
      lost: v.lostBytes,
      indexBytes: bytes(JSON.stringify(v.rows)) - 2,
      ids: v.rows.map((r) => r.id),
      hash: f.hash,
    };
  });
  const turns = trace.turns.map((turn) => ({
    usage: turn.usage,
    ms: turn.ms,
    request: turn.requestHash,
    submitted: !turn.calls.length && turn.status === "completed",
    actions: turn.actions.map((a) => ({
      tool: a.name,
      error: a.error,
      skip: !!a.rejected,
      hash: digest(a.output),
    })),
  }));
  const charge = raw.bills.reduce((s, b) => s + b.amount, 0);
  const actual = raw.bills.map((b) => [b.label, b.amount, b.uncertain]);
  const expected = [
    ...trace.turns.map((r) => ["openai", inferenceCost(job.model, r.usage), false]),
    ...t.exchanges
      .filter((e) => e.basis !== "blocked")
      .map((e) => ["exa" + e.path, e.cost, e.basis === "reserved"]),
  ];
  ensure(digest(actual.sort()) === digest(expected.sort()), "Unreconciled workflow costs");
  const entry = {
    id: job.id,
    started: raw.started,
    rawHash: raw.hash,
    gradeHash: digest(scored),
    sdkHash: digest(sdk),
    ms: trace.ms,
    startupMs: t.startupMs,
    lookupMicros: t.lookupMicros,
    policy: digest([trace.instructions, trace.tools]),
    input: digest([trace.input, trace.followup]),
    usage: usage(trace.turns),
    charge,
    packet,
    turns,
    frames,
    pages,
    spans: t.spans,
    replies: t.wire.map((w) => digest(w.reply)),
    truncations: actions(trace).filter((a) => a.output.endsWith("[output truncated by host]")).length,
  };
  verifyEntry(entry, job, label);
  return { entry, scored, sdk };
}
export type Entry = ReturnType<typeof summarizeRaw>["entry"];
type Scored = { entry: Entry; job: Job; verdict: Grade; label: string };
export function verifyEntry(e: Entry, job: Job, label: string): Scored {
  const { packet, turns, frames, spans, pages } = e;
  const total = turns.reduce(
    (a, t) => ({
      input: a.input + t.usage.input,
      cached: a.cached + t.usage.cached,
      output: a.output + t.usage.output,
    }),
    { input: 0, cached: 0, output: 0 },
  );
  ensure(
    e.id === job.id &&
      digest(total) === digest(e.usage) &&
      turns.length <= limits.turns &&
      total.input <= limits.input &&
      total.output <= limits.output,
    "Invalid job or usage",
  );
  const actions = turns.flatMap((t) => t.actions);
  ensure(
    actions.length <= limits.calls &&
      actions.length === spans.length &&
      actions.filter((a) => !a.skip).length === frames.length,
    "Invalid action counts",
  );
  let charge = 0,
    end = 0;
  const bounds: number[] = [];
  for (const t of turns) {
    ensure(t.usage.output <= 4096, "Generation limit");
    charge += inferenceCost(job.model, t.usage);
    if (t.submitted) {
      ensure(!t.actions.length, "Tool call counted as a submission");
      bounds.push(end);
    }
    end += t.actions.filter((a) => !a.skip).length;
  }
  ensure(
    bounds.length <= 2 && ["complete", "exhausted"].includes(packet.status),
    "Invalid workflow status",
  );
  if (packet.status === "complete")
    ensure(bounds.length === 2 && e.ms <= limits.ms, "Missing timely submissions");
  for (const [i, p] of pages.entries()) {
    ensure(Number.isSafeInteger(p.cost) && p.cost >= 0 && p.cost <= searchCap, "Invalid retrieval cost");
    if (p.basis === "blocked")
      ensure(p.cost === 0 && p.status === 400 && p.hits.length === 0, "Billed denial");
    else if (p.basis === "reserved")
      ensure(
        i < requestsPerTrial &&
          [400, 422].includes(p.status) &&
          !p.hits.length &&
          p.cost > 0 &&
          p.cost % 1_000_000 === 0,
        "Unexplained service reservation",
      );
    else
      ensure(
        i < requestsPerTrial && (p.basis === "reported" || p.basis === "estimate") && p.status === 200,
        "Unsettled service operation",
      );
    charge += p.cost;
  }
  ensure(charge === e.charge && charge <= job.cap, "Wrong trial cost");
  const retrievalAt: number[] = [];
  let f = 0,
    w = 0;
  const ids = new Set<string>();
  for (const [i, a] of actions.entries()) {
    const s = spans[i],
      native = !a.skip && a.tool !== "execute_js";
    ensure(
      s.exchanges[0] === retrievalAt.length &&
        s.exchanges[1] >= s.exchanges[0] &&
        s.exchanges[1] <= pages.length &&
        s.wire[0] === w &&
        s.wire[1] === w + Number(native),
      "Invalid request alignment",
    );
    if (native) ensure(job.channel === "mcp", "Unexpected MCP operation");
    if (a.skip || (!native && job.channel === "mcp"))
      ensure(s.exchanges[0] === s.exchanges[1], "Unexpected underlying operation");
    if (a.skip) continue;
    if (native) w++;
    while (retrievalAt.length < s.exchanges[1]) retrievalAt.push(f);
    const view = frames[f++];
    ensure(
      view.error === a.error &&
        view.displayHash === a.hash &&
        view.display <= maxDisplay &&
        view.native <= maxDisplay &&
        view.lost >= 0 &&
        view.display === view.native + view.overhead - view.lost,
      "Unmatched tool display",
    );
    for (const id of view.ids) {
      ensure(!ids.has(id) && /^p[0-9a-f]{6}$/.test(id), "Bad passage ID");
      ids.add(id);
    }
    ensure(view.overhead === view.ids.length * 10, "Incorrect annotation cost");
    if (job.mode === "plain" || view.error)
      ensure(!view.ids.length && !view.lost, "Unexpected annotation");
  }
  ensure(w === e.replies.length && retrievalAt.length === pages.length, "Unmatched requests");
  for (const [i, stage] of packet.stages.entries()) {
    ensure(
      stage.end === (bounds[i] ?? end) && (bounds[i] !== undefined || !stage.answer),
      "Wrong submission boundary",
    );
    for (const proof of Object.values(stage.claims)) {
      for (const v of [proof.copied, proof.required, proof.offered, proof.selected]) {
        if (!v) continue;
        const at = retrievalAt[v.exchange];
        ensure(at < stage.end && pages[v.exchange]?.hits[v.hit] === v.hash, "Incorrect service witness");
        const index = "action" in v ? v.action : v.display;
        if (index !== undefined)
          ensure(index >= at && index < stage.end && !frames[index].error, "Late or absent witness");
        if ("id" in v) ensure(frames[v.action].ids.includes(v.id), "Unissued reference");
      }
    }
  }
  const verdict = grade(job, label, packet);
  ensure(digest(verdict) === e.gradeHash, "Workflow verdict changed");
  return { entry: e, job, verdict, label };
}
export type Result = Scored;
