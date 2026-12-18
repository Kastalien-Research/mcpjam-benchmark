import { join } from "node:path";
import { submissions } from "../agent.ts";
import { bytes, digest, ensure, read, record, type Args } from "../core.ts";
import { replayArchive } from "../passages/archive.ts";
import { fresh, type FreshTask } from "../passages/fresh.ts";
import { page } from "../passages/sources.ts";
import { type Workflow } from "../passages/trial.ts";
import { experiment, paired } from "../services/study.ts";
import { grade, present, support, type Receipt } from "./judge.ts";
import { brief, decode, protocol } from "./protocol.ts";

// Test the new path with the old service bytes. No old answer, quote or
// historical grade is converted to a new score. The test author supplies
// exact values, then varies one property of the supporting reference.
export function recordings(root: string) {
  const { rows } = replayArchive("evidence/measured", experiment);
  let trials = 0,
    apiResponses = 0,
    wireReplies = 0,
    structured = 0,
    over12KiB = 0,
    references = 0;
  let witnesses = 0,
    rejectedSource = 0,
    rejectedPrivate = 0,
    rejectedLate = 0,
    rejectedText = 0;
  const replayed: string[] = [];
  const covered = new Set<string>();
  for (const { label, job, entry } of rows) {
    if (!Object.hasOwn(fresh, job.task)) continue;
    const { channel, provider: p, id } = paired(job);
    const task = job.task as FreshTask;
    const { trial: t, hash } = read<{ trial: Workflow; hash: string }>(join(root, label, id + ".json"));
    ensure(digest(t) === hash && hash === entry.rawHash, "Raw recording differs from archive");
    const opening = submissions(t.trace)[0];
    const before = opening ? t.trace.turns.slice(0, t.trace.turns.indexOf(opening)) : t.trace.turns;
    const openingEnd = before.flatMap((t) => t.actions).filter((a) => !a.rejected).length;
    trials++;
    const delivered = t.spans.map((span, i) => {
      const exchanges = t.exchanges.slice(...span.exchanges);
      const wire = t.wire.slice(...span.wire);
      const w = wire[0];
      ensure(wire.length <= 1, "Ambiguous native reply");
      if (channel === "api") apiResponses += exchanges.length;
      if (w) {
        wireReplies++;
        if (record(w.reply) && w.reply.structuredContent !== undefined) {
          structured++;
          if (bytes(JSON.stringify(w.reply.structuredContent)) > 12288) over12KiB++;
        }
      }
      const a = {
        callId: "call" + i,
        name: w?.call.name ?? "execute_js",
        args: w?.call.args ?? {},
        reply: w?.reply,
        exchanges,
        ms: 0,
      };
      const result = present(p, channel, label + "/" + id, a);
      // Validate every issued reference against the serialized model input.
      const visible = new Map<string, string>();
      function visit(v: unknown) {
        if (record(v) && typeof v.ref === "string" && typeof v.text === "string")
          visible.set(v.ref, v.text);
        if (Array.isArray(v) || record(v)) for (const x of Object.values(v)) visit(x);
      }
      visit(decode(result.body));
      for (const r of result.receipts) ensure(visible.get(r.ref) === r.text, "Broken passage reference");
      references += result.receipts.length;
      replayed.push(result.deliveryHash);
      return result.receipts;
    });
    const answers = ([0, 1] as const).map((stage) => {
      const end = stage ? delivered.length : openingEnd;
      const answer: Args = {};
      for (const [k, rule] of Object.entries(brief(task, stage).facts)) {
        const hit = delivered
          .slice(0, end)
          .flat()
          .find((r) => page(r.url) === page(rule.url) && support(task, k, r.text));
        answer[k] = { value: rule.value, ref: hit?.ref ?? null };
      }
      if (stage) answer.decision = fresh[task].decision;
      return { end, answer: JSON.stringify(answer) };
    });
    const verdict = grade(p, task, delivered, answers);
    for (const f of verdict.fields.filter((f) => f.supported)) {
      witnesses++;
      covered.add([p, channel, task, f.key].join("/"));
      const invalid = (patch: Partial<Receipt>) => {
        const copy = delivered.map((list) =>
          list.map((r) => (r.ref === f.ref ? { ...r, ...patch } : r)),
        );
        ensure(
          !grade(p, task, copy, answers).fields.find((x) => x.key === f.key)?.supported,
          "Accepted corrupt witness",
        );
      };
      invalid({ url: "https://example.invalid/fake" });
      rejectedSource++;
      invalid({ upstream: [] });
      rejectedPrivate++;
      invalid({ text: "unrelated" });
      rejectedText++;
      if (!f.stage) {
        const late = grade(p, task, delivered, [{ ...answers[0], end: 0 }, answers[1]]);
        ensure(
          !late.fields.find((x) => x.key === f.key)?.supported,
          "Accepted evidence from a later turn",
        );
        rejectedLate++;
      }
    }
  }
  ensure(
    trials === 128 && structured > 0 && over12KiB > 0 && witnesses > 0 && rejectedLate > 0,
    "Incomplete saved controls",
  );
  for (const { job } of rows) {
    if (!Object.hasOwn(fresh, job.task)) continue;
    const { provider, channel } = paired(job);
    ensure(
      [...covered].some((s) => s.startsWith(provider + "/" + channel + "/")),
      "Missing positive provider control",
    );
  }
  return {
    protocol,
    trials,
    apiResponses,
    wireReplies,
    structured,
    over12KiB,
    references,
    witnesses,
    rejectedSource,
    rejectedPrivate,
    rejectedLate,
    rejectedText,
    deliveryDigest: digest(replayed),
  };
}

if (import.meta.main) console.log(JSON.stringify(recordings(process.argv[2] ?? "runs"), null, 2));
