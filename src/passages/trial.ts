import { actions, instructions, submissions, type Infer, type Opening } from "../agent.ts";
import { bytes, digest, ensure, now, record, type Input } from "../core.ts";
import { auditSession, searchSession, type Session, type Workspace } from "../live/trial.ts";
import { type Meter } from "../live/gateway.ts";
import type { Counter } from "../counting.ts";
import { hitsFor, maxDisplay, render, type Hit, type Passage, type Render } from "./index.ts";
import { jobCase, policy, prompts } from "./tasks.ts";
import type { Job } from "./plan.ts";

export type WorkflowSpec = {
  workspace: Workspace;
  policy: string;
  questions: readonly [string, string];
  hits: typeof hitsFor;
};
const setup = (job: Job, spec?: WorkflowSpec) => {
  const [content, followup] = spec?.questions ?? prompts(job.task, job.mode, job.contract);
  return {
    input: [{ role: "user", content }] as Input[],
    instructions: instructions + "\n" + (spec?.policy ?? policy),
    followup,
    maxBytes: maxDisplay,
  };
};
type Frame = { native: string; error: boolean; micros: number; count: number; hash: string };
export type Workflow = Session & { frames: Frame[]; lookupMicros: number; resolved: unknown[] };
export type View = Render & { error: boolean; hits: Hit[] };
const code = (ms: number) => Math.round(ms * 1000);
const noLabel = (native: string) => render(native, [], 0, "", new Set(), false);
export function parse(answer: string) {
  try {
    const obj = JSON.parse(answer);
    if (record(obj)) return obj;
  } catch {
    /* first submission only */
  }
  return {};
}
function resolve(answer: string, keys: string[], book: Map<string, Passage>, enabled: boolean) {
  const obj = parse(answer),
    out: Record<string, unknown> = {};
  for (const k of keys) {
    const c = obj[k];
    if (!record(c)) continue;
    if (enabled && typeof c.ref === "string") {
      const row = book.get(c.ref);
      if (row) out[k] = { value: c.value, url: row.url, quote: row.quote };
    } else if (typeof c.url === "string" && typeof c.quote === "string")
      out[k] = { value: c.value, url: c.url, quote: c.quote };
  }
  return out;
}
function endOf(session: Session, index: number) {
  const stop = submissions(session.trace)[index];
  const before = stop
    ? session.trace.turns.slice(0, session.trace.turns.indexOf(stop))
    : session.trace.turns;
  return before.flatMap((t) => t.actions).filter((a) => !a.rejected).length;
}
export const scopeFor = (label: string, job: Job) => digest([label, job.id]);
export async function runWorkflow(
  job: Job,
  label: string,
  infer: Infer,
  gateway: Meter,
  spec?: WorkflowSpec,
  count?: Counter,
  onInvalid?: (session: Session) => void,
  opening?: Opening,
): Promise<Workflow> {
  ensure(!!job.measured === !!count, "Unexpected admission policy");
  const frames: Frame[] = [],
    hits: Hit[] = [],
    ids = new Set<string>(),
    book = new Map<string, Passage>();
  const scope = scopeFor(label, job);
  const session = await searchSession(
    { ...job, workspace: spec?.workspace },
    job.model,
    infer,
    gateway,
    setup(job, spec),
    (native, error, span) => {
      const start = now(),
        enabled = job.mode !== "plain";
      if (enabled) hits.push(...(spec?.hits ?? hitsFor)(span, gateway.exchanges, gateway.wire));
      const view = enabled && !error ? render(native, hits, frames.length, scope, ids) : noLabel(native);
      for (const row of view.rows) book.set(row.id, row);
      const micros = enabled ? code(now() - start) : 0;
      frames.push({ native, error, micros, count: view.rows.length, hash: digest(view.rows) });
      return view.text;
    },
    count,
    opening,
  );
  if (session.trace.status === "invalid") onInvalid?.(session);
  ensure(
    session.trace.status !== "invalid",
    "Invalid assignment " + job.id + " · " + session.trace.reason,
  );
  const resolved: unknown[] = [];
  const task = jobCase(job.task);
  let lookupMicros = 0;
  for (const [i, brief] of [task.opening, task.followup].entries()) {
    const end = endOf(session, i);
    const answer = submissions(session.trace)[i]?.text ?? "";
    const keys = Object.keys(brief.facts);
    const start = now();
    // Only references visible to this submission are resolvable. Reconstruct
    // that prefix at delivery without granting an early claim future evidence.
    const available = new Map([...book].filter(([, v]) => v.action < end));
    resolved.push(resolve(answer, keys, available, job.mode === "point"));
    lookupMicros += code(now() - start);
  }
  return { ...session, frames, resolved, lookupMicros };
}

// Rebuild every label from the original service object, wire reply and
// unannotated display, then check the exact request the agent received.
export function auditWorkflow(job: Job, label: string, t: Workflow, spec?: WorkflowSpec) {
  const calls = actions(t.trace);
  ensure(t.trace.model === job.model, "Wrong workflow model");
  ensure(!!job.measured === Array.isArray(t.trace.admissions), "Wrong admission policy");
  const hits: Hit[] = [],
    ids = new Set<string>(),
    views: View[] = [];
  const scope = scopeFor(label, job);
  const native = calls.map((a, k) => {
    if (a.rejected) return a.output;
    const f = t.frames[views.length];
    ensure(
      f &&
        f.error === a.error &&
        bytes(f.native) <= maxDisplay &&
        Number.isSafeInteger(f.micros) &&
        f.micros >= 0,
      "Invalid host frame",
    );
    const obtained = (spec?.hits ?? hitsFor)(t.spans[k], t.exchanges, t.wire);
    hits.push(...obtained);
    const view = render(f.native, hits, views.length, scope, ids, job.mode !== "plain" && !a.error);
    ensure(
      view.text === a.output && digest(view.rows) === f.hash && view.rows.length === f.count,
      "Passage delivery mismatch",
    );
    views.push({ ...view, error: a.error, hits: obtained });
    return f.native;
  });
  ensure(views.length === t.frames.length, "Extra frame");
  auditSession(t, { ...job, workspace: spec?.workspace }, setup(job, spec), native);
  const task = jobCase(job.task);
  const stages = [task.opening, task.followup].map((brief, i) => {
    const end = endOf(t, i),
      answer = submissions(t.trace)[i]?.text ?? "";
    const book = new Map(
      views
        .slice(0, end)
        .flatMap((v) => v.rows)
        .map((r) => [r.id, r]),
    );
    const resolved = resolve(answer, Object.keys(brief.facts), book, job.mode === "point");
    return { end, answer, resolved };
  });
  ensure(digest(t.resolved) === digest(stages.map((s) => s.resolved)), "Delivered evidence changed");
  return { views, stages };
}
