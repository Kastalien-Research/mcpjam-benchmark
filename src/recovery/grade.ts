import { bytes, digest, ensure, record, type Action, type Input, type Verdict } from "../core.ts";
import { restore, resume, type Condition, type Opening } from "./workspace.ts";
import type { Doc } from "./cases.ts";

type Route = "retained" | "historical" | "reacquired" | "new";
type Reference = { source: string; route: Route };
export type RecoveryMetrics = {
  searches: number;
  repeatedQueries: number;
  fetches: number;
  duplicateFetches: number;
  failedCalls: number;
  firstHistorical: number | null;
  firstNewRequired: number | null;
  priorRequired: number;
  priorVisible: number;
  priorCited: number;
  pureHistorical: number;
  newRequired: number;
  newVisible: number;
  newCited: number;
};
export type RecoveryVerdict = Verdict & { recovery: RecoveryMetrics };
const normalize = (s: string) => s.toLowerCase().trim().replace(/\s+/g, " ");
const count = (set: Set<string>, test: (x: string) => boolean) => [...set].filter(test).length;

// Replay from fresh state. The answer key describes admissible passage sets.
// Only observations actually delivered to this continuation grant a reference.
export function gradeRecovery(
  cond: Condition,
  opening: Opening,
  input: Input[],
  actions: Action[],
  answer: string,
  edition: 1 | 2 = 2,
  structured = false,
): RecoveryVerdict {
  const workspace = restore(cond, opening);
  ensure(digest(input) === digest(resume(cond, opening, structured)), "Incorrect history delivered");
  const { key } = workspace.task;
  const visible = new Map<string, Reference>();
  const before = new Map<string, string>();
  const required = new Set(Object.values(key).flatMap((v) => v.requires));
  const prior = new Set<string>();
  const queries = new Set<string>(),
    fetched = new Set<string>(),
    repeated = new Set<string>();
  const observe = (receipt: string, doc: Doc, route: Route) => {
    for (const p of Object.keys(doc.passages)) {
      const ref = receipt + "." + p;
      if (!visible.has(ref)) visible.set(ref, { source: doc.id + "." + p, route });
    }
  };
  for (const e of workspace.entries) {
    if (e.doc) {
      before.set(e.doc.id, digest(e.doc));
      fetched.add(e.doc.id);
      for (const p of Object.keys(e.doc.passages))
        if (required.has(e.doc.id + "." + p)) prior.add(e.doc.id + "." + p);
      if (cond.history === "B0") observe(e.receipt, e.doc, "retained");
    }
    if (e.call.name === "search") queries.add(normalize(String(e.call.args.query)));
  }
  const recovery: RecoveryMetrics = {
    searches: 0,
    repeatedQueries: 0,
    fetches: 0,
    duplicateFetches: 0,
    failedCalls: 0,
    firstHistorical: null,
    firstNewRequired: null,
    priorRequired: prior.size,
    priorVisible: 0,
    priorCited: 0,
    pureHistorical: 0,
    newRequired: required.size - prior.size,
    newVisible: 0,
    newCited: 0,
  };
  for (const [i, a] of actions.entries()) {
    if (a.rejected) {
      recovery.failedCalls++;
      continue;
    }
    const { name, args } = a;
    const result = workspace.run({ name, args });
    ensure(
      (structured || bytes(result.output) <= 4096) &&
        result.output === a.output &&
        result.error === a.error,
      "Unverifiable acquisition at call " + (i + 1),
    );
    if (a.error) recovery.failedCalls++;
    if (name === "search") {
      recovery.searches++;
      const q = normalize(String(args.query));
      if (queries.has(q)) recovery.repeatedQueries++;
      queries.add(q);
    }
    if (name === "fetch") {
      recovery.fetches++;
      if (typeof args.id === "string" && fetched.has(args.id)) {
        recovery.duplicateFetches++;
        repeated.add(args.id);
      }
    }
    if (a.error || !["fetch", "reopen"].includes(name)) continue;
    const { receipt, document: doc } = JSON.parse(a.output) as { receipt: string; document?: Doc };
    if (!doc) continue;
    const previous = before.get(doc.id);
    if (previous) ensure(digest(doc) === previous, "Version drift in synthetic corpus");
    if (name === "fetch") fetched.add(doc.id);
    const fromBefore = opening.events.some((e) => e.output === a.output);
    if (name === "reopen" && fromBefore) recovery.firstHistorical ??= i + 1;
    if (!previous && Object.keys(doc.passages).some((k) => required.has(doc.id + "." + k)))
      recovery.firstNewRequired ??= i + 1;
    observe(receipt, doc, previous ? (fromBefore ? "historical" : "reacquired") : "new");
  }
  const covered = new Set([...visible.values()].map((v) => v.source));
  recovery.priorVisible = count(prior, (s) => covered.has(s));
  recovery.newVisible = count(required, (s) => !prior.has(s) && covered.has(s));

  const issues: string[] = [];
  let data: unknown;
  try {
    data = JSON.parse(answer);
  } catch {
    issues.push("invalid JSON");
  }
  if (!record(data) || digest(Object.keys(data).sort()) !== digest(Object.keys(key).sort()))
    issues.push("wrong submission keys");
  const cited = new Set<string>(),
    pure = new Set<string>();
  const results = Object.entries(key).map(([name, rule]) => {
    const value = record(data) ? data[name] : null;
    const claim = record(value) ? value : {};
    const correct = claim.value === rule.answer;
    if (!correct)
      issues.push(
        name +
          (claim.value === null
            ? " abstained"
            : rule.answer === null
              ? " false certainty"
              : " wrong or missing value"),
      );
    const shape =
      digest(Object.keys(claim).sort()) === digest(["evidence", "value"]) &&
      Array.isArray(claim.evidence);
    if (!shape) issues.push(name + " malformed claim");
    const evidence: unknown[] = Array.isArray(claim.evidence) ? claim.evidence : [];
    const found = new Set<string>(),
      routes = new Set<string>();
    let applicable = true;
    for (const ref of evidence) {
      const observed = typeof ref === "string" ? visible.get(ref) : undefined;
      if (!observed) {
        applicable = false;
        issues.push(name + " invisible citation");
        continue;
      }
      const { source, route } = observed;
      const corroborates = edition >= 2 && rule.corroboration?.includes(source);
      if ((!rule.requires.includes(source) && !corroborates) || found.has(source)) {
        applicable = false;
        issues.push(name + " inapplicable or redundant passage");
        continue;
      }
      found.add(source);
      routes.add(route);
      cited.add(source);
      if (route === "historical" && !repeated.has(source.split(".")[0])) pure.add(source);
    }
    const supported = shape && applicable && rule.requires.every((p) => found.has(p)) && correct;
    if (!supported) {
      routes.add("unsupported");
      issues.push(name + " lacks complete support");
    }
    return { name, correct, supported, routes: [...routes].sort() };
  });
  recovery.priorCited = count(prior, (s) => cited.has(s));
  recovery.pureHistorical = pure.size;
  recovery.newCited = count(required, (s) => !prior.has(s) && cited.has(s));
  return {
    pass: issues.length === 0,
    semantic: results.every((f) => f.correct),
    issues,
    fields: results,
    recovery,
  };
}
