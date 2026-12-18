import { readFileSync } from "node:fs";
import { replayArchive } from "../passages/archive.ts";
import { delivered } from "../passages/delivery.ts";
import { jobCase } from "../passages/tasks.ts";
import { parse } from "../passages/trial.ts";
import { record, ensure } from "../core.ts";
import { experiment } from "./study.ts";
import { results, checkSchedule } from "./measured.ts";

// Only include the data needed to explain the paired verdicts. No raw pages,
// unpublished model identifiers, queries, code or supplementary pilot jobs.
export function explorerData(run: ReturnType<typeof results>) {
  const groups = Map.groupBy(
    run.trials.map((t, i) => ({ t, r: run.rows[i] })).filter(({ t }) => t.cohort !== "measured-pilot"),
    ({ t }) => t.label + "/" + t.task + "/" + t.provider,
  );
  return [...groups.values()].map((g) => {
    const { label, task, round, provider, family, cohort } = g[0].t;
    const rule = jobCase(task);
    const paths = (["api", "mcp"] as const).map((ch) => {
      const { t, r } = g.find(({ t }) => t.channel === ch)!;
      const e = r.entry,
        end = delivered(e).end;
      const fields = e.packet.stages.flatMap((stage, i) => {
        const data = parse(stage.answer),
          expected = (i ? rule.followup : rule.opening).facts;
        return Object.entries(stage.claims).map(([key, c]) => {
          const f = r.verdict.fields.find((f) => f.name === key)!;
          const item = data[key];
          const actual = record(item) ? item.value : undefined;
          const location = !c.required
            ? "Absent from source results"
            : !c.required.via
              ? "Missing in server text"
              : c.required.display === undefined
                ? "Missing from display"
                : c.required.display >= end
                  ? "Never sent to model"
                  : "Received";
          return [
            key,
            actual === undefined ? "—" : String(actual).slice(0, 55),
            String(expected[key].value),
            location,
            f.supported,
            f.defect || (!f.correct ? "wrong value" : ""),
            !!c.copied?.literal,
            f.delivered?.quote.slice(0, 420) ?? "",
            expected[key].url,
            f.delivered?.url.slice(0, 220) ?? "",
          ];
        });
      });
      return {
        scores: [t.legacy, t.countOnly, t.literalOnly, t.strict],
        reason: e.packet.reason,
        answers: e.packet.stages.map((s) => s.answer),
        rejections: t.invalidParameters,
        interruption: t.interruptions,
        first: t.firstInPair,
        keys: e.packet.stages.map((s) => Object.keys(parse(s.answer)).join(", ").slice(0, 135)),
        issues: r.verdict.issues.filter((s) => s.includes("keys") || s.includes("search")),
        fields,
        answer: String(parse(e.packet.stages[1].answer).decision ?? "—").slice(0, 65),
        expected: rule.decision,
        input: t.input,
        requests: t.requests,
        workload: t.workloadUSD,
        checks: e.admissions!.map((m) => [
          m.turn + 1,
          m.used,
          m.forecast,
          m.count,
          m.turn < e.turns.length,
        ]),
      };
    });
    return { label, task, round, provider, family, cohort, paths };
  });
}
export function explorer(run: ReturnType<typeof results>) {
  const template = readFileSync(new URL("./explorer.html", import.meta.url), "utf8");
  const marker = "__BENCHMARK_EVIDENCE__";
  ensure(template.split(marker).length === 2, "Missing data slot");
  return template.replace(marker, () => JSON.stringify(explorerData(run)).replaceAll("<", "\\u003c"));
}
if (import.meta.main) {
  const { batches } = replayArchive(process.argv[2] ?? "evidence/measured", experiment);
  checkSchedule(batches, true);
  process.stdout.write(explorer(results(batches)));
}
