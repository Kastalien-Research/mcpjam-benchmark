// Regrade the original study without changing its records. Public proofs
// add only new literal-copy witnesses, never new answers, timing or sources.
import { join } from "node:path";
import { digest, ensure, read } from "../core.ts";
import { replayArchive } from "../passages/archive.ts";
import { summarizeRaw, verifyEntry, type Raw } from "../passages/record.ts";
import { observations } from "./metrics.ts";
import { experiment, paired, study } from "./study.ts";

function original() {
  const { rows, batches, index } = replayArchive("evidence/services", experiment);
  return { rows, obs: observations(rows, batches), index };
}

export function projectAudit() {
  const { rows, index } = original();
  return {
    archive: digest(index),
    records: rows.map(({ entry, label, job }) => {
      const raw = read<Raw>(join("runs", label, job.id + ".json"));
      const spec = study(paired(job));
      ensure(
        digest(raw.job) === digest(job) &&
          digest(summarizeRaw(raw, label, spec).entry) === digest(entry),
        "Changed original",
      );
      const revised = summarizeRaw({ ...raw, job: { ...job, literalCopies: true } }, label, spec).entry;
      const changes = revised.packet.stages.flatMap((s, i) =>
        Object.entries(s.claims).flatMap(([field, c]) =>
          c.copied?.literal ? [{ stage: i, field, witness: c.copied }] : [],
        ),
      );
      return { raw: entry.rawHash, changes, grade: revised.gradeHash, sdk: revised.sdkHash };
    }),
  };
}
export type LiteralAudit = ReturnType<typeof projectAudit>;
export function verifyAudit(audit: LiteralAudit) {
  const { rows, obs, index } = original();
  ensure(
    audit.archive === digest(index) && audit.records.length === rows.length,
    "Changed audit population",
  );
  return rows.map(({ entry, job, label, verdict }, i) => {
    const r = audit.records[i],
      m = obs[i];
    ensure(r.raw === entry.rawHash, "Changed source recording");
    const packet = structuredClone(entry.packet);
    for (const { stage, field, witness } of r.changes) {
      const target = packet.stages[stage]?.claims[field];
      ensure(
        target &&
          target.copied?.display === undefined &&
          witness.literal === true &&
          witness.via &&
          witness.display !== undefined,
        "Invalid literal correction",
      );
      target.copied = witness;
    }
    const { verdict: revised } = verifyEntry(
      { ...entry, packet, gradeHash: r.grade, sdkHash: r.sdk },
      { ...job, literalCopies: true },
      label,
      study(paired(job)),
    );
    ensure(!verdict.pass || revised.pass, "Unexpected reversal");
    const supported = revised.fields.filter((f) => f.supported).length;
    return {
      cohort: m.cohort,
      label,
      trial: job.id,
      provider: m.provider,
      channel: m.channel,
      task: m.task,
      original: m.strict,
      revised: +revised.pass,
      before: m.supported,
      after: supported,
      literalFields: r.changes.map((x) => x.field).join("|"),
      remaining: revised.issues.join(" | "),
    };
  });
}
