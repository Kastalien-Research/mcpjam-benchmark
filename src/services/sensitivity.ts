// Post hoc diagnostic. Never used by the live scorer. Test a narrowly
// defined feature of the two BLS releases without giving credit for a
// paraphrase, an uncollected month asserted without evidence, or a passage
// that was never shown to the model.
import { join } from "node:path";
import { digest, ensure, read, save } from "../core.ts";
import { replayArchive } from "../passages/archive.ts";
import { findWitness, matchingText } from "../passages/grade.ts";
import { sheet } from "../passages/metrics.ts";
import type { Raw, Result } from "../passages/record.ts";
import { page } from "../passages/sources.ts";
import { jobCase } from "../passages/tasks.ts";
import { auditWorkflow } from "../passages/trial.ts";
import { observations } from "./metrics.ts";
import { experiment, paired, study } from "./study.ts";

export const unbox = (normalized: string) => normalized.replaceAll(" | | ", " ");
export const alternateClause = /\bhousehold survey data were not collected for october 2025\b/;
export function population() {
  return ["services", "measured"].flatMap((name) => {
    const { rows, batches } = replayArchive("evidence/" + name, experiment);
    const obs = observations(rows, batches);
    return rows.flatMap((r, i) =>
      ["gap", "employment", "prices"].includes(r.job.task) ? [{ ...r, cohort: obs[i].cohort }] : [],
    );
  });
}
function eligible({ job, verdict }: Result) {
  const f = verdict.fields.find((f) => f.name === "october")!;
  const rule = jobCase(job.task).followup.facts.october;
  const q = f.delivered;
  if (
    !f.correct ||
    !q ||
    !["wrong passage", "unverified copy"].includes(f.defect) ||
    page(q.url) !== page(rule.url)
  )
    return;
  // Both defects occur only after format, authority and length have passed.
  const text = matchingText(job)(q.quote),
    anchor = rule.anchor.test(text);
  if (!anchor && !(job.task === "gap" && alternateClause.test(text))) return;
  return { url: q.url, text, anchor };
}
export function projectSensitivity(items: ReturnType<typeof population>) {
  return items.map((r) => {
    const { job, label, entry } = r;
    const raw = read<Raw>(join("runs", label, job.id + ".json"));
    ensure(entry.rawHash === digest(raw.trial), "Changed BLS recording");
    const submission = eligible(r);
    if (submission) {
      const { views } = auditWorkflow(job, label, raw.trial, study(paired(job)));
      const normalize = matchingText(job);
      const timely = views.slice(0, entry.packet.stages[1].end);
      const ordinary = findWitness(timely, submission.url, submission.text, normalize);
      const border = findWitness(timely, submission.url, submission.text, (s) => unbox(normalize(s)));
      const witness = ordinary?.display !== undefined ? ordinary : border;
      if (witness?.display !== undefined)
        return { raw: entry.rawHash, witness, box: ordinary?.display === undefined };
    }
    return { raw: entry.rawHash };
  });
}
export type Sensitivity = ReturnType<typeof projectSensitivity>;
export function verifySensitivity(items: ReturnType<typeof population>, audit: Sensitivity) {
  ensure(items.length === audit.length, "BLS audit size mismatch");
  return items.map((r, i) => {
    const { label, job, entry: e, cohort, verdict: g } = r;
    const { raw, witness: w, box } = audit[i],
      sub = eligible(r);
    ensure(raw === e.rawHash, "Wrong BLS sample");
    if (w) {
      const stage = e.packet.stages[1],
        ix = e.spans.findIndex((a) => a.exchanges[0] <= w.exchange && w.exchange < a.exchanges[1]);
      const frame = e.turns
        .flatMap((t) => t.actions)
        .slice(0, ix)
        .filter((a) => !a.skip).length;
      ensure(
        sub &&
          typeof box === "boolean" &&
          w.via === true &&
          w.quote === sub.text &&
          page(w.url) === page(sub.url) &&
          Number.isSafeInteger(w.exchange) &&
          Number.isSafeInteger(w.hit) &&
          w.hit >= 0 &&
          ix >= 0 &&
          e.pages[w.exchange]?.hits[w.hit] === w.hash &&
          w.display !== undefined &&
          Number.isSafeInteger(w.display) &&
          w.display >= frame &&
          w.display < stage.end &&
          !e.frames[w.display].error,
        "Invalid BLS witness",
      );
    } else ensure(box === undefined, "Orphan BLS flag");
    const only =
      g.issues.length === 1 &&
      ["october wrong passage", "october unverified copy"].includes(g.issues[0]);
    return {
      cohort,
      label,
      trial: job.id,
      task: job.task,
      provider: paired(job).provider,
      channel: job.channel,
      original: +g.pass,
      octoberSupported: +g.fields.find((f) => f.name === "october")!.supported,
      additionalProof: +!!w,
      borderRemoved: +!!box,
      alternate: +(!!w && !sub?.anchor),
      borderOnly: +(g.pass || !!(only && w && sub?.anchor && box)),
      withAlternate: +(g.pass || !!(only && w)),
    };
  });
}
if (import.meta.main) {
  const path = "evidence/measured-sensitivity.json";
  const items = population();
  const create = process.argv.includes("--export");
  const data = create ? undefined : read<{ audit: Sensitivity; hash: string }>(path);
  const audit = data?.audit ?? projectSensitivity(items),
    hash = digest(audit);
  if (data) ensure(data.hash === hash, "Changed BLS evidence");
  const rows = verifySensitivity(items, audit);
  if (create) save(path, { audit, hash });
  if (process.argv.includes("--csv")) process.stdout.write(sheet(rows));
  else
    console.log(
      "Verified October sensitivity on",
      rows.length,
      "assignments including controls and pilots.",
    );
}
