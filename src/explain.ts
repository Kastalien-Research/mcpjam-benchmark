import { money } from "./budget.ts";
import { record } from "./core.ts";
import type { Scored } from "./evidence.ts";
import { tasks } from "./live/tasks.ts";
import { phases, scoreOmission } from "./omission/grade.ts";
import { scoreReference } from "./references.ts";

function parse(text: string): Record<string, unknown> {
  try {
    const value = JSON.parse(text);
    if (record(value)) return value;
  } catch {
    /* leave malformed submissions unparsed */
  }
  return {};
}

// Only summarize verified records. Model text is data, never terminal markup.
const show = (v: unknown) =>
  (JSON.stringify(v) ?? "missing").replace(/[\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "�");
export function explain({ label, job, e, grade, original, calls }: Scored) {
  const proof = e.proof,
    fields = grade.fields;
  const lines = [
    (grade.pass ? "PASS" : "FAIL") + " · " + label + "/" + job.id + " · " + job.model,
    fields.filter((f) => f.correct).length +
      "/" +
      fields.length +
      " values correct · " +
      fields.filter((f) => f.supported).length +
      "/" +
      fields.length +
      " fields supported · " +
      calls +
      " tool attempts · " +
      money(e.charge),
  ];
  if (grade.issues.length) lines.push("Reasons · " + grade.issues.join(" · "));
  if (original.pass !== grade.pass)
    lines.push(
      "Original grade · " + (original.pass ? "PASS" : "FAIL") + " · " + original.issues.join(" · "),
    );
  if (proof.kind === "live") {
    const { channel, task, stages } = proof.packet;
    for (const [i, stage] of stages.entries()) {
      const claims = parse(stage.answer);
      if (!Object.keys(claims).length) lines.push("Submission " + (i + 1) + " · " + show(stage.answer));
      for (const [name, rule] of Object.entries(tasks[task][i].rules)) {
        const field = fields.find((f) => f.name === name)!;
        const item = claims[name],
          claim = record(item) ? item : {};
        lines.push("", name + " · " + show(claim.value) + " · " + field.routes.join(", "));
        if (!field.correct) lines.push("  Expected " + show(rule.value));
        lines.push("  Submitted " + show(claim.url) + " · " + show(claim.quote));
        const matches = stage.available[name];
        const conveyed = (m: (typeof matches)[number]) => channel === "api" || !!m.server;
        const first =
          matches.find((m) => conveyed(m) && m.display) ?? matches.find(conveyed) ?? matches[0];
        if (!first) {
          lines.push("  No required passage in the recorded service results for " + rule.url);
          continue;
        }
        const path = ["Exa request " + (first.exchange + 1)];
        if (channel === "mcp")
          path.push(
            first.server ? "MCP action " + (first.server.index + 1) : "absent from that MCP reply",
          );
        path.push(first.display ? "display " + (first.display.index + 1) : "no display with URL");
        lines.push(
          "  Required evidence · " + path.join(" → "),
          "  " + show(first.source.url) + " · " + show(first.source.excerpt) + " (normalized)",
        );
      }
    }
  } else if (proof.kind === "recovery" && "recovery" in grade) {
    const g = grade.recovery;
    lines.push(
      g.duplicateFetches +
        " duplicate fetches · " +
        g.pureHistorical +
        " prior passages reused without a repeat attempt · " +
        g.newCited +
        "/" +
        g.newRequired +
        " new passages cited",
    );
    const submitted = proof.run.turns.find((t) => t.status === "completed" && t.calls.length === 0);
    const data = parse(submitted?.text ?? "");
    for (const f of fields)
      lines.push(f.name + " · " + f.routes.join(", ") + " · " + show(data[f.name]));
  } else if (proof.kind === "omission") {
    const review = scoreOmission(proof.packet);
    lines.push("View · " + proof.packet.representation);
    for (const name of phases) {
      const g = review.phases[name],
        phase = proof.packet.phases[name];
      lines.push(
        name +
          " · " +
          (g.pass ? "PASS" : "FAIL") +
          " · " +
          g.reads +
          " original reads · " +
          g.fields[0].routes.join(", "),
        "  " + show(parse(phase.text)),
      );
      if (g.underivable) lines.push("  The required sentence was unavailable in this view.");
    }
  } else if (proof.kind === "citations") {
    const { packet } = proof,
      review = scoreReference(packet);
    lines.push(
      "Table · " +
        packet.ids.length +
        " passages · " +
        (review.answerable ? "both facts available" : "incomplete evidence"),
    );
    const data = parse(packet.answer);
    for (const f of fields) {
      lines.push(f.name + " · " + f.routes.join(", ") + " · " + show(data[f.name]));
      lines.push("  Delivered " + show(review.delivered[f.name]));
    }
  }
  return lines.join("\n");
}
