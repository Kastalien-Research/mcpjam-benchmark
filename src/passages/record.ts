import { actions, usage, audit, request, forecast } from "../agent.ts";
import { inferenceCost, limits, requestsPerTrial, searchCap, type Bill } from "../budget.ts";
import { bytes, digest, ensure, record } from "../core.ts";
import { inspector } from "../inspector.ts";
import { allowance, checkAdmissions, countLabel, holds } from "../counting.ts";
import { price, type Exchange } from "../live/gateway.ts";
import { archivePages } from "./sources.ts";
import { grade, project, displaced, type Grade } from "./grade.ts";
import { maxDisplay } from "./index.ts";
import { prompts } from "./tasks.ts";
import { witnessForOpening, rewrapped } from "./opening.ts";
import type { Job } from "./plan.ts";
import { type Workflow, type WorkflowSpec } from "./trial.ts";

export type RequestInfo = {
  operation: "search" | "read" | "other";
  domainRestricted: boolean;
  outsideDomain: number;
  bytes: number;
};
type Projected = {
  status: number;
  basis: Exchange["basis"];
  info?: RequestInfo;
};
export type Study = WorkflowSpec & {
  provider: string;
  requestCap: number;
  reserve: (exchange: Exchange) => number;
  items: (exchange: Exchange) => unknown[];
  describe: (exchange: Exchange) => RequestInfo;
  check: (pages: Projected[], openingEnd: number) => string[];
};
function withChecks(g: Grade, pages: Projected[], openingEnd: number, study?: Study) {
  const issues = study?.check(pages, openingEnd) ?? [];
  return issues.length ? { ...g, pass: false, issues: [...g.issues, ...issues] } : g;
}
export type Raw = { job: Job; started: string; trial: Workflow; bills: Bill[]; hash: string };
// Full private trials can reconstruct the compact evidence and the original SDK export.
// No raw pages, search queries, JS programs or request identifiers in the projection.
export function summarizeRaw(raw: Raw, label: string, study?: Study) {
  const { job, trial: t } = raw;
  ensure(raw.hash === digest(t), "Changed workflow trace");
  const { views, packet } = project(job, label, t, study);
  const { trace } = t;
  const pages = t.exchanges.map((e) => {
    if (e.basis === "reserved")
      ensure(
        (study ? [400, 404, 422] : [400, 422]).includes(e.status) &&
          e.cost === (study?.reserve(e) ?? price(e.path, e.body, archivePages)) &&
          e.cost > 0,
        "Unexpected pending service operation",
      );
    const results = study
      ? study.items(e)
      : record(e.response) && Array.isArray(e.response.results)
        ? e.response.results
        : [];
    return {
      ...(study ? { info: study.describe(e) } : {}),
      request: digest([e.path, e.body]),
      hits: results.map(digest),
      basis: e.basis,
      cost: e.cost,
      status: e.status,
      ms: e.ms,
    };
  });
  const openingEnd = packet.stages[0].end;
  const openingCalls =
    t.spans
      .filter((_, i) => !actions(t.trace)[i].rejected)
      .slice(0, openingEnd)
      .at(-1)?.exchanges[1] ?? 0;
  const scored = withChecks(grade(job, label, packet), pages, openingCalls, study);
  const sdk = inspector(job.id, t.trace, scored);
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
    ...(trace.admissions ? { forecastInput: turn.forecastInput } : {}),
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
    ...(trace.admissions ?? []).map((r) => [countLabel, allowance(job.model, r.forecast), true]),
    ...t.exchanges
      .filter((e) => e.basis !== "blocked")
      .map((e) => [(study?.provider ?? "exa") + e.path, e.cost, e.basis === "reserved"]),
  ];
  ensure(digest(actual.sort()) === digest(expected.sort()), "Unreconciled workflow costs");
  const u = usage(trace.turns);
  const over =
    trace.reason === "input admission"
      ? u.input +
        (trace.admissions?.at(-1)?.count ??
          forecast(request(trace, audit(trace), limits.output - u.output)).input) -
        limits.input
      : 0;
  const parameterErrors = t.wire.flatMap(({ reply }, i) =>
    record(reply) && reply.protocolError === -32602 ? [i] : [],
  );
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
    usage: u,
    admissionOver: over,
    ...(trace.admissions
      ? { admissions: trace.admissions, countAllowance: holds(job.model, trace.admissions) }
      : {}),
    displaced: displaced(
      job,
      t.frames.map((f) => f.native),
      views,
      packet,
    ),
    charge,
    packet,
    alternateOpening: witnessForOpening(packet, views, job),
    turns,
    frames,
    pages,
    spans: t.spans,
    replies: t.wire.map((w) => digest(w.reply)),
    ...(parameterErrors.length ? { parameterErrors } : {}),
    truncations: actions(trace).filter((a) => a.output.endsWith("[output truncated by host]")).length,
  };
  verifyEntry(entry, job, label, study);
  return { entry, scored, sdk };
}
export type Entry = ReturnType<typeof summarizeRaw>["entry"];
type Scored = { entry: Entry; job: Job; verdict: Grade; label: string };
export function verifyEntry(e: Entry, job: Job, label: string, study?: Study): Scored {
  const { packet, turns, frames, spans, pages } = e;
  ensure(!!job.measured === Array.isArray(e.admissions), "Wrong admission record");
  ensure(
    e.admissions ? e.countAllowance === holds(job.model, e.admissions) : e.countAllowance === undefined,
    "Wrong count allowance",
  );
  if (e.admissions) {
    checkAdmissions(turns, e.admissions, packet.reason);
    if (packet.reason === "input admission")
      ensure(
        e.usage.input + e.admissions.at(-1)!.count - limits.input === e.admissionOver,
        "Wrong input excess",
      );
  }
  ensure(
    Number.isSafeInteger(e.admissionOver) &&
      e.admissionOver >= 0 &&
      e.admissionOver > 0 === (packet.reason === "input admission"),
    "Unmatched budget denial",
  );
  const [content, followup] = study?.questions ?? prompts(job.task, job.mode, job.contract);
  ensure(e.input === digest([[{ role: "user", content }], followup]), "Unmatched research instructions");
  const natural = (v: number) => Number.isSafeInteger(v) && v >= 0;
  const hash = (s: string) => typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
  ensure(
    [e.ms, e.startupMs, e.lookupMicros, e.truncations].every(natural) &&
      [e.rawHash, e.gradeHash, e.sdkHash, e.policy, ...e.replies].every(hash),
    "Invalid workflow measurements",
  );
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
    ensure(
      hash(t.request) && natural(t.ms) && t.usage.output <= 4096,
      "Generation limit or invalid turn",
    );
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
    ensure(
      bounds.length === 2 && turns.at(-1)?.submitted && e.ms <= limits.ms,
      "Missing timely submissions",
    );
  else
    ensure(
      ["input admission", "time", "incomplete generation", "output", "calls", "turns"].includes(
        packet.reason,
      ),
      "Missing budget stop",
    );
  for (const [i, p] of pages.entries()) {
    ensure(hash(p.request) && p.hits.every(hash) && natural(p.ms), "Invalid service record");
    ensure(
      Number.isSafeInteger(p.cost) && p.cost >= 0 && p.cost <= (study?.requestCap ?? searchCap),
      "Invalid retrieval cost",
    );
    if (p.basis === "blocked")
      ensure(p.cost === 0 && p.status === 400 && p.hits.length === 0, "Billed denial");
    else if (p.basis === "reserved")
      ensure(
        i < requestsPerTrial &&
          (study ? [400, 404, 422] : [400, 422]).includes(p.status) &&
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
  ensure(charge + holds(job.model, e.admissions) === e.charge && charge <= job.cap, "Wrong trial cost");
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
        [view.native, view.display, view.overhead, view.lost, view.micros, view.indexBytes].every(
          natural,
        ) &&
        hash(view.hash) &&
        hash(view.displayHash) &&
        (view.ids.length > 0 ? view.indexBytes > 0 : view.indexBytes === 0) &&
        view.displayHash === a.hash &&
        view.display <= maxDisplay &&
        view.native <= maxDisplay &&
        view.lost <= view.native &&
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
  if (e.parameterErrors) {
    let previous = -1;
    for (const index of e.parameterErrors) {
      const i = spans.findIndex((s) => s.wire[0] === index && s.wire[1] === index + 1);
      ensure(
        natural(index) &&
          index > previous &&
          i >= 0 &&
          actions[i].error &&
          spans[i].exchanges[0] === spans[i].exchanges[1],
        "Invalid parameter rejection",
      );
      previous = index;
    }
  }
  for (const [i, stage] of packet.stages.entries()) {
    ensure(
      stage.end === (bounds[i] ?? end) && (bounds[i] !== undefined || !stage.answer),
      "Wrong submission boundary",
    );
    const proofs = Object.values(stage.claims);
    if (i === 0 && e.alternateOpening) proofs.push(e.alternateOpening);
    for (const proof of proofs) {
      for (const v of [proof.copied, proof.required, proof.offered, proof.selected]) {
        if (!v) continue;
        ensure(natural(v.exchange) && natural(v.hit) && hash(v.hash), "Invalid service witness");
        const at = retrievalAt[v.exchange];
        ensure(at < stage.end && pages[v.exchange]?.hits[v.hit] === v.hash, "Incorrect service witness");
        const index = "action" in v ? v.action : v.display;
        if (index !== undefined)
          ensure(
            natural(index) &&
              index >= at &&
              index < stage.end &&
              !frames[index].error &&
              (!("via" in v) || v.via),
            "Late or absent witness",
          );
        if ("id" in v) ensure(frames[v.action].ids.includes(v.id), "Unissued reference");
      }
    }
  }
  const openingEnd = retrievalAt.filter((i) => i < packet.stages[0].end).length;
  const verdict = withChecks(grade(job, label, packet), pages, openingEnd, study);
  rewrapped(job, label, packet, e.alternateOpening);
  const lost = new Set<string>();
  for (const { name, at } of e.displaced) {
    const stage = packet.stages.find((s) => Object.hasOwn(s.claims, name));
    ensure(
      !lost.has(name) &&
        stage &&
        natural(at) &&
        at < stage.end &&
        frames[at].lost > 0 &&
        stage.claims[name].required?.display === undefined,
      "Invalid display loss",
    );
    lost.add(name);
  }
  ensure(digest(verdict) === e.gradeHash, "Workflow verdict changed");
  return { entry: e, job, verdict, label };
}
export type Result = Scored;
