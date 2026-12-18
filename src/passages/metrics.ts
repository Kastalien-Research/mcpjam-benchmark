import { inferenceCost, USD } from "../budget.ts";
import { bytes, digest, ensure, record } from "../core.ts";
import { parse } from "./trial.ts";
import { matchingText } from "./grade.ts";
import { pending } from "./batch.ts";
import { recompute } from "./derive.ts";
import { rewrapped } from "./opening.ts";
import type { Batch } from "./batch.ts";
import type { Result } from "./record.ts";
import { jobCase, type Task } from "./tasks.ts";
import { page } from "./sources.ts";

export function family(task: Task) {
  return page(Object.values(jobCase(task).opening.facts)[0].url).split("/")[0];
}
// The host sends the full previous conversation with every request. Count
// label bytes carried by that history, even when the provider caches them.
// These are UTF-8 bytes, never a token estimate.
export function carriedBytes(e: Result["entry"]) {
  let next = 0,
    previous = 0,
    carried = 0;
  for (const t of e.turns) {
    carried += previous;
    for (const a of t.actions) if (!a.skip) previous += e.frames[next++].overhead;
  }
  return carried;
}

// Roster and missing-month diagnostics are descriptive. Neither relaxes the
// required serialization, citation or decision in the frozen grader.
function special(r: Result) {
  const follow = parse(r.entry.packet.stages[1].answer);
  const registry = ["registry", "sqlite43", "sqlite49"].includes(r.job.task);
  const list =
    registry && typeof follow.decision === "string"
      ? follow.decision
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
  const expected = jobCase(r.job.task).decision.split(",");
  const gap = ["gap", "employment", "prices"].includes(r.job.task);
  const october = record(follow.october) ? follow.october : {};
  return {
    rosterJobs: +registry,
    rosterMissing: registry ? expected.filter((v) => !list.includes(v)).length : 0,
    rosterExtra: [...new Set(list)].filter((v) => !expected.includes(v)).length,
    gapJobs: +gap,
    statedUnknown: +(gap && october.value === null),
    assertedOctober: +(gap && october.value != null),
  };
}
export function data(rows: Result[], batches: Batch[]) {
  return rows.map((result) => {
    const { label, job, entry: e, verdict: g } = result;
    const d = batches.find((b) => b.manifest.design.label === label)!.manifest.design;
    const f = g.fields,
      actions = e.turns.flatMap((t) => t.actions);
    const count = (pred: (a: (typeof f)[number]) => boolean) => f.filter(pred).length;
    // Separate a verifiable pointer to the wrong source from a citation
    // whose URL and quote cannot be found together. Neither earns support.
    const task = jobCase(job.task);
    const claims = e.packet.stages.flatMap((s, i) =>
      Object.entries(s.claims).map(([k, proof]) => {
        const raw = parse(s.answer)[k];
        const c = record(raw) ? raw : {};
        const ref = typeof c.ref === "string";
        const supplied = ref || (typeof c.url === "string" && typeof c.quote === "string");
        const bound = ref ? !!proof.selected : proof.copied?.display !== undefined;
        const issued = e.frames.slice(0, s.end).flatMap((v) => v.ids);
        const field = f.find((a) => a.name === k)!;
        const labelCopied =
          typeof c.quote === "string" &&
          [...c.quote.matchAll(/\[(p[0-9a-f]{6})\]/g)].some((m) => issued.includes(m[1]));
        const rule = (i ? task.followup : task.opening).facts[k];
        // Sensitivity only. Keep real prior delivery, authority and anchor
        // requirements but disregard serialization and quote length.
        const linked =
          bound &&
          field.correct &&
          !!field.delivered &&
          page(field.delivered.url) === page(rule.url) &&
          rule.anchor.test(matchingText(job)(field.delivered.quote));
        return { supplied, bound, field, selected: proof.selected?.id, labelCopied, linked };
      }),
    );
    const inference = inferenceCost(job.model, e.usage),
      retrieval = e.charge - inference - (e.countAllowance ?? 0);
    const answered = e.turns.filter((t) => t.submitted).reduce((s, t) => s + t.usage.output, 0);
    const allFacts = f.every((v) => v.correct);
    const allSupported = f.every((v) => v.supported);
    const { computed, original, after } = recompute(result);
    const wrapped = rewrapped(job, label, e.packet, e.alternateOpening);
    const selected = claims.flatMap((c) => (c.selected ? [c.selected] : []));
    return {
      label,
      trial: job.id,
      suite: d.suite,
      round: d.round,
      seed: d.seed,
      model: job.model,
      task: job.task,
      family: family(job.task),
      channel: job.channel,
      mode: job.mode,
      strict: +g.pass,
      semantic: +g.semantic,
      decision: +g.decision,
      recomputable: +(computed !== undefined),
      changedDecision: +(computed !== undefined && computed !== original),
      decisionGained: +(!g.decision && after.decision),
      decisionLost: +(g.decision && !after.decision),
      recomputedStrict: +after.pass,
      strictGained: +(!g.pass && after.pass),
      strictLost: +(g.pass && !after.pass),
      wrongKeys: +g.issues.some((s) => s.endsWith("wrong keys")),
      singleClaim: +!!wrapped,
      singleGrounded: +!!wrapped?.fields[0].supported,
      singleStrict: +(wrapped ?? g).pass,
      allFacts: +allFacts,
      allSupported: +allSupported,
      linkedResult: +(g.semantic && e.packet.status === "complete" && claims.every((c) => c.linked)),
      interpretationError: +(allFacts && !g.decision),
      groundedDecisionError: +(allSupported && !g.decision),
      unsupportedResult: +(g.semantic && !allSupported),
      allVisible: +f.every((v) => v.visible),
      allPointable: +f.every((v) => v.pointable),
      visibleUnsupportedResult: +(g.semantic && !allSupported && f.every((v) => v.visible)),
      twoSubmissions: +(e.turns.filter((t) => t.submitted).length === 2),
      required: f.length,
      correct: count((v) => v.correct),
      acquired: count((v) => v.acquired),
      conveyed: count((v) => v.conveyed),
      visible: count((v) => v.visible),
      pointable: count((v) => v.pointable),
      supported: count((v) => v.supported),
      correctUnsupported: count((v) => v.correct && !v.supported),
      absent: count((v) => !v.acquired),
      notShown: count((v) => v.acquired && !v.visible),
      shownUnsupported: count((v) => v.visible && !v.supported),
      refs: count((v) => v.ref),
      resolved: count((v) => v.ref && !!v.delivered),
      validRefs: count((v) => v.ref && v.supported),
      selectedIds: new Set(selected).size,
      missedOffer: count((v) => v.pointable && !v.supported),
      supplied: claims.filter((c) => c.supplied).length,
      bound: claims.filter((c) => c.bound).length,
      unbound: claims.filter((c) => c.supplied && !c.bound).length,
      wrongBound: claims.filter((c) => c.bound && c.field.defect === "wrong authority").length,
      copiedLabels: claims.filter((c) => c.labelCopied).length,
      wrongBoundPassage: claims.filter((c) => c.bound && c.field.defect === "wrong passage").length,
      mixed: e.packet.stages.reduce(
        (s, p) =>
          s +
          Object.values(parse(p.answer)).filter(
            (c) => record(c) && typeof c.ref === "string" && ("quote" in c || "url" in c),
          ).length,
        0,
      ),
      copies: count((v) => !v.ref && !!v.delivered),
      validCopies: count((v) => !v.ref && v.supported),
      copyWhenOffered: count((v) => !v.ref && !!v.delivered && v.pointable),
      tooLong: count((v) => v.defect === "quote length"),
      wrongAuthority: count((v) => v.defect === "wrong authority"),
      wrongPassage: count((v) => v.defect === "wrong passage"),
      missing: count((v) => ["malformed", "missing citation"].includes(v.defect)),
      unverified: count((v) => v.defect === "unverified copy"),
      unresolved: count((v) => v.defect === "unresolved ID"),
      knownUnknown: count((v) => v.unavailable && v.supported),
      ...special(result),
      issues: g.issues.join(" | "),
      status: e.packet.status,
      inputStop: +(e.packet.reason === "input admission"),
      admissionOver: e.admissionOver,
      removableStop: +(
        e.admissionOver > 0 && e.admissionOver <= e.frames.reduce((s, v) => s + v.overhead, 0)
      ),
      displaced: e.displaced.length,
      calls: e.turns.length,
      actions: actions.length,
      toolErrors: actions.filter((a) => a.error).length,
      exaRequests: e.pages.filter((p) => p.basis !== "blocked").length,
      estimated: e.pages.filter((p) => p.basis === "estimate").length,
      rejectedRequests: e.pages.filter((p) => p.basis === "reserved").length,
      reservedUSD: pending([e]) / USD,
      settledUSD: (e.charge - pending([e])) / USD,
      blocked: e.pages.filter((p) => p.basis === "blocked").length,
      input: e.usage.input,
      cached: e.usage.cached,
      output: e.usage.output,
      answerTokens: answered,
      otherTokens: e.usage.output - answered,
      labels: e.frames.reduce((s, r) => s + r.ids.length, 0),
      markerBytes: e.frames.reduce((s, r) => s + r.overhead, 0),
      carriedMarkerBytes: carriedBytes(e),
      indexBytes: e.frames.reduce((s, r) => s + r.indexBytes, 0),
      displayBytes: e.frames.reduce((s, r) => s + r.display, 0),
      clippedBytes: e.frames.reduce((s, r) => s + r.lost, 0),
      clippedViews: e.frames.filter((r) => r.lost > 0).length,
      deliveredBytes: f.reduce((s, v) => s + (v.delivered ? bytes(JSON.stringify(v.delivered)) : 0), 0),
      truncations: e.truncations,
      indexMicros: e.frames.reduce((s, r) => s + r.micros, 0),
      lookupMicros: e.lookupMicros,
      ms: e.ms,
      startupMs: e.startupMs,
      inferenceUSD: inference / USD,
      exaUSD: retrieval / USD,
      totalUSD: e.charge / USD,
      uncachedUSD: (retrieval + inferenceCost(job.model, { ...e.usage, cached: 0 })) / USD,
    };
  });
}
export function series(r: Row) {
  return ["first", "second"].includes(r.suite)
    ? "primary"
    : r.suite.startsWith("earlier")
      ? "earlier"
      : r.suite;
}
export type Row = ReturnType<typeof data>[number];
export function sheet(rows: object[]) {
  return (
    [
      Object.keys(rows[0]).join(","),
      ...rows.map((r) =>
        Object.values(r)
          .map((v) => (typeof v === "string" ? '"' + v.replaceAll('"', '""') + '"' : v))
          .join(","),
      ),
    ].join("\n") + "\n"
  );
}
export type Measure = { [K in keyof Row]: Row[K] extends number ? K : never }[keyof Row];
export const sum = (rs: Row[], k: Measure) => rs.reduce((n, r) => n + r[k], 0);
type Factor = "channel" | "mode";
export function paired(rows: Row[], factor: Factor, a: string, b: string) {
  const keys = (r: Row) => digest([r.label, r.task, r.model, factor === "channel" ? r.mode : r.channel]);
  const rs = rows.filter((r) => [a, b].includes(r[factor]));
  return [...Map.groupBy(rs, keys).values()].map((group) => {
    const first = group.find((r) => r[factor] === a),
      second = group.find((r) => r[factor] === b);
    ensure(group.length === 2 && first && second, "Missing or repeated matched arm");
    return {
      first,
      second,
      cell: first.strict ? (second.strict ? "both" : "lost") : second.strict ? "gained" : "neither",
    };
  });
}
export function differences(rows: Row[], factor: Factor, a: string, b: string) {
  const ps = paired(rows, factor, a, b);
  ensure(ps.length, "No matched observations");
  const count = (cell: string) => ps.filter((p) => p.cell === cell).length;
  const delta = (key: Measure, group = ps) =>
    group.reduce((s, r) => s + r.second[key] - r.first[key], 0);
  const drop = (unit: "task" | "family") => {
    const keys = [...new Set(ps.map((p) => p.first[unit]))];
    if (keys.length < 2) return;
    const values = keys.map((k) => {
      const g = ps.filter((r) => r.first[unit] !== k);
      return {
        omitted: k,
        points: (100 * delta("strict", g)) / g.length,
        dollarsPerJob: delta("totalUSD", g) / g.length,
      };
    });
    const range = (ns: number[]) => [Math.min(...ns), Math.max(...ns)];
    return {
      points: range(values.map((v) => v.points)),
      dollarsPerJob: range(values.map((v) => v.dollarsPerJob)),
    };
  };
  return {
    n: ps.length,
    both: count("both"),
    gained: count("gained"),
    lost: count("lost"),
    neither: count("neither"),
    points: (100 * delta("strict")) / ps.length,
    usd: delta("totalUSD"),
    dropTask: drop("task"),
    dropFamily: drop("family"),
  };
}
export function disagreement(rows: Row[]) {
  let pairs = 0,
    disagree = 0;
  for (const group of Map.groupBy(rows, (r) => digest([r.model, r.channel, r.task, r.mode])).values()) {
    const passed = sum(group, "strict");
    pairs += (group.length * (group.length - 1)) / 2;
    disagree += passed * (group.length - passed);
  }
  return { pairs, disagree };
}
