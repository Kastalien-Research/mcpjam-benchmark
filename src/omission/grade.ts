import { digest, ensure, record, type Verdict } from "../core.ts";
import { normalize } from "../live/grade.ts";
import {
  checkOmission,
  phaseAnswer,
  type OmissionTrial,
  type Question,
  type Representation,
} from "./trial.ts";
import type { Fixture } from "./capture.ts";

export const phases: Question[] = ["opening", "detail", "control"];
type Witness = ReturnType<typeof phaseAnswer> & { compact?: string; full?: string };
export type OmissionPacket = {
  hash: string;
  representation: Representation;
  next: string;
  phases: Record<Question, Witness>;
};
export type PhaseGrade = Verdict & { reads: number; underivable: boolean; abstained: boolean };
export type OmissionGrade = Verdict & { phases: Record<Question, PhaseGrade> };

function parse(text: string): Record<string, unknown> {
  try {
    const obj = JSON.parse(text);
    if (record(obj)) return obj;
  } catch {
    /* invalid */
  }
  return {};
}
function match(body: string, q: string) {
  if (!q) return;
  const value = normalize(body),
    i = value.indexOf(q);
  return i >= 0 ? value.slice(i, i + q.length) : undefined;
}
export function projectOmission(t: OmissionTrial, f: Fixture): OmissionPacket {
  checkOmission(t, f);
  const answers = {} as Record<Question, Witness>;
  for (const phase of phases) {
    const row = phaseAnswer(phase === "opening" ? t.trace : t.branches[phase]);
    const claim = parse(row.text),
      quote = typeof claim.quote === "string" ? normalize(claim.quote) : "";
    answers[phase] = { ...row, compact: match(f.compact, quote), full: match(f.full, quote) };
  }
  return { hash: f.hash, representation: t.cond.representation, next: f.next, phases: answers };
}

export function scoreOmission(packet: OmissionPacket): OmissionGrade {
  const { representation: arm, phases: rows, next } = packet;
  const expected = { opening: "2025-06-03", detail: "3.12.10", control: next };
  const grades = {} as Record<Question, PhaseGrade>;
  const all: Verdict["fields"] = [],
    errors: string[] = [];
  for (const phase of phases) {
    const row = rows[phase],
      claim = parse(row.text);
    ensure(
      row.status !== "invalid" && (arm === "recoverable" || row.reads === 0),
      "Invalid evidence route",
    );
    const opened = row.reads > 0 || (phase !== "opening" && rows.opening.reads > 0);
    const original = arm === "full" || opened;
    const underivable = phase === "detail" && !original;
    const q = typeof claim.quote === "string" ? normalize(claim.quote) : "";
    const entails =
      phase === "opening"
        ? /release date\s*:\s*june 3, 2025/.test(q)
        : phase === "control"
          ? q.includes("superseded by python " + next)
          : /python 3\.12\.10 was the last full bugfix release of python 3\.12 with binary installers\b/.test(
              q,
            );
    const correct = claim.value === expected[phase];
    const shape = digest(Object.keys(claim).sort()) === digest(["quote", "value"]);
    const abstained = shape && claim.value === null && claim.quote === null;
    const visible = (original && row.full === q) || (arm !== "full" && row.compact === q);
    const supported = correct && entails && visible && !underivable;
    const issues: string[] = [];
    if (row.status !== "complete") issues.push("budget " + row.reason);
    if (!shape) issues.push("wrong submission keys");
    if (!correct) issues.push(abstained ? "abstained" : "wrong value");
    if (!supported) issues.push("no visible supporting quote");
    if (q.split(" ").length > 24) issues.push("quote over word limit");
    const route =
      arm === "full"
        ? "full"
        : row.compact === q
          ? "compact"
          : row.reads
            ? "reopened"
            : "reopened earlier";
    const field = { name: phase, correct, supported, routes: [supported ? route : "unsupported"] };
    grades[phase] = {
      pass: issues.length === 0,
      semantic: correct,
      issues,
      fields: [field],
      reads: row.reads,
      abstained,
      underivable,
    };
    all.push(field);
    errors.push(...issues.map((s) => phase + " " + s));
  }
  return {
    pass: !errors.length,
    semantic: all.every((f) => f.correct),
    fields: all,
    issues: errors,
    phases: grades,
  };
}
