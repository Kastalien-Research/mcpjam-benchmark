import { join } from "node:path";
import { submissions } from "../agent.ts";
import { digest, ensure, read, save } from "../core.ts";
import { replayArchive } from "../passages/archive.ts";
import { fresh, type FreshTask } from "../passages/fresh.ts";
import type { Workflow } from "../passages/trial.ts";
import { experiment, paired } from "../services/study.ts";
import { compareDelivery, coverage, type Comparison } from "../terra/preservation.ts";

function assignments() {
  return replayArchive("evidence/measured", experiment).rows.flatMap(({ label, job, entry }) => {
    const { provider, channel, id } = paired(job);
    return channel !== "mcp" || !Object.hasOwn(fresh, job.task)
      ? []
      : [{ label, id, provider, task: job.task as FreshTask, traceHash: entry.rawHash }];
  });
}

// Re-render historical requests, with no counterfactual agent answers. A single
// search hit can be suitable for more than one fact, never more than once
// for the same field in a job. Keep misses in acquisition separate.
export function historical(root = "runs") {
  const rows = assignments().map((link) => {
    const { label, id, provider, task, traceHash } = link;
    const { trial } = read<{ trial: Workflow }>(join(root, label, id + ".json"));
    ensure(traceHash === digest(trial), "Wrong archived response");
    const answers = submissions(trial.trace);
    const turns = trial.trace.turns;
    const first = answers.length ? turns.slice(0, turns.indexOf(answers[0])) : turns;
    const boundary = first.flatMap((t) => t.actions).filter((a) => !a.rejected).length;
    const events: { stage: number; comparison: Comparison }[] = [];
    for (const [i, span] of trial.spans.entries()) {
      const replies = trial.wire.slice(...span.wire);
      ensure(replies.length <= 1, "Ambiguous provider operation");
      if (!replies.length) continue;
      const [{ call, reply }] = replies;
      const comparison = compareDelivery(provider, task, label + "/" + id, {
        callId: "call" + i,
        ...call,
        reply,
        exchanges: trial.exchanges.slice(...span.exchanges),
        ms: 0,
      });
      if (comparison) events.push({ stage: i < boundary ? 0 : 1, comparison });
    }
    return { link, submitted: answers.length, events };
  });
  return { rows, seal: digest(rows) };
}
export type Historical = ReturnType<typeof historical>;
export function replayHistorical(data: Historical) {
  ensure(
    data.seal === digest(data.rows) && digest(data.rows.map((r) => r.link)) === digest(assignments()),
    "Historical assignment drift",
  );
  return data.rows.map(({ link, events, submitted }) => {
    ensure(
      submitted >= 0 && submitted <= 2 && events.every((e) => e.stage === 0 || e.stage === 1),
      "Bad stage",
    );
    const fields = coverage(link.task, events);
    const count = (key: "upstream" | "direct" | "mcp") => fields.filter((f) => f[key]).length;
    return {
      ...link,
      submitted,
      calls: events.length,
      fields: fields.length,
      upstream: count("upstream"),
      direct: count("direct"),
      mcp: count("mcp"),
    };
  });
}
if (import.meta.main) {
  const path = "evidence/comparison/history.json";
  const data = process.argv[2] === "export" ? historical() : read<Historical>(path);
  const results = replayHistorical(data);
  for (const task of Object.keys(fresh)) {
    const rows = results.filter((r) => r.task === task);
    console.log(
      task,
      rows.length,
      "sessions",
      ...(["calls", "fields", "upstream", "direct", "mcp"] as const).map(
        (k) => k + " " + rows.reduce((s, r) => s + r[k], 0),
      ),
    );
  }
  if (process.argv[2] === "export") save(path, data);
  if (process.argv[2] === "private") ensure(data.seal === historical().seal, "Different private source");
}
