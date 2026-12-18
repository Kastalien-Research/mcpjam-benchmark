import { delivered } from "./delivery.ts";
import { money } from "../budget.ts";
import { record } from "../core.ts";
import { pending } from "./batch.ts";
import { recompute } from "./derive.ts";
import { rewrapped } from "./opening.ts";
import type { Result } from "./record.ts";
import { jobCase } from "./tasks.ts";
import { parse } from "./trial.ts";

const show = (s: unknown) =>
  (JSON.stringify(s) ?? "missing").replace(/[\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "�");
export function explain({ entry: e, job: j, label, verdict: g }: Result) {
  const task = jobCase(j.task);
  const rows = [
    (g.pass ? "PASS" : "FAIL") + " · " + label + "/" + j.id + " · " + j.model + " · " + money(e.charge),
    g.fields.filter((f) => f.supported).length +
      "/" +
      g.fields.length +
      " grounded · " +
      e.usage.input +
      " input tokens · " +
      e.usage.output +
      " output tokens",
  ];
  if (g.issues.length) rows.push(g.issues.join(" · "));
  for (const i of e.parameterErrors ?? [])
    rows.push(
      "  MCP call " +
        (i + 1) +
        " · rejected parameters (-32602) before any upstream request. Error returned to agent.",
    );
  for (const m of e.admissions ?? [])
    rows.push(
      "  Before turn " +
        (m.turn + 1) +
        " · " +
        m.used +
        " prior input + " +
        m.count +
        " counted (" +
        m.forecast +
        " forecast) · " +
        (m.turn < e.turns.length ? "confirmed by model usage" : "stopped before generation"),
    );
  if (e.admissionOver > 0 && !e.admissions)
    rows.push(
      "Conservative forecast over input admission limit by " +
        e.admissionOver +
        " · " +
        e.frames.reduce((s, v) => s + v.overhead, 0) +
        " prior marker bytes",
    );
  for (const d of e.displaced)
    rows.push("Evidence for " + d.name + " displaced in display " + (d.at + 1));
  const rejected = pending([e]) - (e.countAllowance ?? 0);
  if (rejected) rows.push("Includes " + money(rejected) + " reserved for unpriced client rejections.");
  if (e.countAllowance)
    rows.push("Includes " + money(e.countAllowance) + " reserved for input measurements.");
  for (const [i, stage] of e.packet.stages.entries()) {
    const brief = i ? task.followup : task.opening;
    const data = parse(stage.answer);
    rows.push("", brief.ask);
    for (const [k, rule] of Object.entries(brief.facts)) {
      const field = g.fields.find((f) => f.name === k)!;
      const claim = data[k],
        raw = record(claim) ? claim : {};
      const proof = stage.claims[k];
      rows.push(
        "  " +
          k +
          " · " +
          show(raw.value) +
          " · " +
          field.routes[0] +
          (field.correct ? "" : " · expected " + show(rule.value)),
      );
      if (field.ref)
        rows.push(
          "    ID " +
            show(raw.ref) +
            (proof.selected
              ? " · display " + (proof.selected.action + 1)
              : " · no such visible passage"),
        );
      if (field.delivered)
        rows.push("    Delivered " + show(field.delivered.url) + " · " + show(field.delivered.quote));
      if (proof.copied?.literal)
        rows.push("    Literal source match recovered after Markdown normalization.");
      if (!field.supported)
        rows.push(
          "    Required " +
            rule.url +
            " · " +
            (!proof.required
              ? "absent from returned pages"
              : !field.visible
                ? "absent from display"
                : proof.required.display! >= delivered(e).end
                  ? "prepared but no later model call"
                  : "visible in display " + (proof.required.display! + 1)) +
            (proof.offered ? " · available under " + proof.offered.id : ""),
        );
    }
    if (i)
      rows.push(
        "  Decision · " +
          show(data.decision) +
          (g.decision ? " · correct" : " · expected " + show(task.decision)),
      );
  }
  const check = recompute({ entry: e, job: j, label, verdict: g });
  const alternate = rewrapped(j, label, e.packet, e.alternateOpening);
  if (alternate)
    rows.push(
      "  Offline opening-key check · original " +
        show(e.packet.stages[0].answer) +
        " · " +
        (alternate.pass ? "would pass" : "still fails") +
        " · original score retained",
    );
  if (check.computed !== undefined)
    rows.push(
      "  Offline calculation from submitted values · " +
        show(check.computed) +
        " · original score retained",
    );
  return rows.join("\n");
}
