import { digest, ensure, record } from "../core.ts";
import { normalize as standard } from "../live/grade.ts";
import { idFor, sources, quoted, wordLimit, type Passage } from "./index.ts";
import type { Job } from "./plan.ts";
import { page } from "./sources.ts";
import { jobCase } from "./tasks.ts";
import { auditWorkflow, parse, scopeFor, type View, type Workflow, type WorkflowSpec } from "./trial.ts";

// Keep old evidence and the pilot on their original matching rule. In the
// multi-service study, ignore balanced Markdown emphasis like _bugfix release_.
// Preserve internal underscores (including names, release codes and paths).
export function matchingText(job?: Job) {
  if (!job?.markdownEmphasis) return standard;
  return (s: string) =>
    standard(s).replace(
      /(?<![\p{L}\p{N}_])(_{1,2})(?=[^_\s])([^_]{1,140}?)(?<!\s)\1(?![\p{L}\p{N}_])/gu,
      "$2",
    );
}

type Witness = {
  exchange: number;
  hit: number;
  hash: string;
  url: string;
  quote: string;
  via: boolean;
  literal?: true;
  display?: number;
};
export type Evidence = { required?: Witness; copied?: Witness; selected?: Passage; offered?: Passage };
export type Stage = { answer: string; end: number; claims: Record<string, Evidence> };
export type Packet = { status: "complete" | "exhausted"; reason: string; stages: Stage[] };

// An untrusted program printing the expected answer cannot create evidence.
// Also require the returned URL, service hit, server reply where relevant,
// and an observed display before that particular submission.
export function findWitness(views: View[], url: string, needle: string | RegExp, normalize = standard) {
  const key = page(url);
  if (!key || !needle) return;
  let closest: Witness | undefined;
  for (const [i, v] of views.entries()) {
    for (const h of v.hits) {
      if (page(h.url) !== key) continue;
      for (const text of h.sections) {
        const normalized = normalize(text);
        const quote =
          typeof needle === "string"
            ? normalized.includes(needle)
              ? needle
              : undefined
            : needle.exec(normalized)?.[0];
        if (!quote) continue;
        const has = (s: string) => sources(s).some((u) => u.url === key) && normalize(s).includes(quote);
        const via = h.reply === undefined || has(h.reply);
        const match: Witness = {
          exchange: h.exchange,
          hit: h.hit,
          hash: h.hash,
          url: h.url,
          quote,
          via,
        };
        if (!closest || via) closest = match;
        if (!via) continue;
        for (let j = i; j < views.length; j++)
          if (!views[j].error && has(views[j].clean)) return { ...match, display: j };
      }
    }
  }
  return closest;
}

// Markdown link normalization depends on characters beyond the quoted span.
// Accept a literal copy even if that surrounding context changed the match.
// This path still needs the same source, reply, URL and timely display.
export function copyWitness(views: View[], url: string, quote: string, job?: Job) {
  const normalize = matchingText(job),
    needle = normalize(quote);
  const old = findWitness(views, url, needle, normalize);
  if (!job?.literalCopies || old?.display !== undefined || !needle) return old;
  const key = page(url);
  if (!key) return old;
  const encoded = quoted(quote);
  const has = (s: string) =>
    (s.includes(quote) || s.includes(encoded)) && sources(s).some((u) => u.url === key);
  for (const [i, v] of views.entries()) {
    for (const h of v.hits) {
      if (
        page(h.url) !== key ||
        !h.sections.some((s) => s.includes(quote)) ||
        (h.reply !== undefined && !has(h.reply))
      )
        continue;
      const display = views.findIndex((view, j) => j >= i && !view.error && has(view.clean));
      if (display >= 0)
        return {
          exchange: h.exchange,
          hit: h.hit,
          hash: h.hash,
          url: h.url,
          quote: needle,
          via: true,
          display,
          literal: true as const,
        };
    }
  }
  return old;
}

// Bind one submission to the displays available at its own deadline.
export function bindStage(job: Job, views: View[], i: number, answer: string, end: number): Stage {
  const task = jobCase(job.task),
    normalize = matchingText(job);
  const facts = (i === 0 ? task.opening : task.followup).facts;
  const observations = views.slice(0, end),
    cards = observations.flatMap((v) => v.rows);
  const input = parse(answer),
    claims: Record<string, Evidence> = {};
  for (const [k, rule] of Object.entries(facts)) {
    const raw = input[k],
      c = record(raw) ? raw : {};
    const required = findWitness(observations, rule.url, rule.anchor, normalize);
    const offered = cards.find(
      (r) => page(r.url) === page(rule.url) && rule.anchor.test(normalize(r.quote)),
    );
    const selected = cards.find((r) => r.id === c.ref);
    const copied =
      typeof c.url === "string" && typeof c.quote === "string"
        ? copyWitness(observations, c.url, c.quote, job)
        : undefined;
    claims[k] = { required, offered, selected, copied };
  }
  return { answer, end, claims };
}

export function project(job: Job, label: string, t: Workflow, spec?: WorkflowSpec) {
  const { views, stages } = auditWorkflow(job, label, t, spec);
  ensure(t.trace.status !== "invalid", "Invalid trace");
  const packet: Packet = {
    status: t.trace.status,
    reason: t.trace.reason,
    stages: stages.map(({ answer, end }, i) => bindStage(job, views, i, answer, end)),
  };
  return { packet, views };
}
// Audit potential display loss on the identical delivered trajectory. Neither
// the unannotated view nor the answer key can be used to rescue a grade.
export function displaced(job: Job, before: string[], views: View[], packet: Packet) {
  if (!views.some((v) => v.lostBytes)) return [];
  const native = views.map((v, i) => ({ ...v, clean: before[i] }));
  const task = jobCase(job.task);
  return packet.stages.flatMap((stage, i) => {
    const facts = (i ? task.followup : task.opening).facts;
    return Object.entries(facts).flatMap(([name, rule]) => {
      if (stage.claims[name].required?.display !== undefined) return [];
      const at = findWitness(
        native.slice(0, stage.end),
        rule.url,
        rule.anchor,
        matchingText(job),
      )?.display;
      return at !== undefined && views[at].lostBytes > 0 ? [{ name, at }] : [];
    });
  });
}
const exactKeys = (obj: Record<string, unknown>, keys: string[]) =>
  digest(Object.keys(obj).sort()) === digest([...keys].sort());
const lengthOK = (q: string) => q.length > 0 && q.split(/\s+/).length <= wordLimit;

export function grade(job: Job, label: string, packet: Packet) {
  const normalize = matchingText(job);
  const task = jobCase(job.task),
    problems: string[] = [];
  const scope = scopeFor(label, job);
  ensure(packet.status !== "complete" || !packet.reason, "Unexpected stop reason");
  ensure(packet.stages.length === 2, "Missing stage");
  if (packet.status !== "complete") problems.push("budget " + packet.reason);
  const facts = [task.opening, task.followup].flatMap((brief, i) => {
    const { answer, end, claims } = packet.stages[i],
      data = parse(answer);
    const keys = Object.keys(brief.facts);
    ensure(exactKeys(claims, keys), "Missing evidence fields");
    if (!exactKeys(data, i ? [...keys, "decision"] : keys))
      problems.push("stage " + (i + 1) + " wrong keys");
    return Object.entries(brief.facts).map(([name, rule]) => {
      const item = data[name],
        c = record(item) ? item : {};
      const { required, offered, selected, copied } = claims[name];
      if (required)
        ensure(
          page(required.url) === page(rule.url) && rule.anchor.test(required.quote),
          "Unrelated availability witness",
        );
      for (const row of [offered, selected])
        if (row)
          ensure(
            job.mode !== "plain" && row.action >= 0 && row.action < end && row.id === idFor(scope, row),
            "Unverified reference",
          );
      if (offered)
        ensure(
          page(offered.url) === page(rule.url) && rule.anchor.test(normalize(offered.quote)),
          "Wrong offered passage",
        );
      if (selected) ensure(c.ref === selected.id, "Selected reference changed");
      if (copied)
        ensure(
          (copied.literal === undefined ||
            (job.literalCopies &&
              copied.literal === true &&
              copied.display !== undefined &&
              copied.via)) &&
            typeof c.quote === "string" &&
            page(c.url) === page(copied.url) &&
            normalize(c.quote) === copied.quote,
          "Copied evidence changed",
        );
      const ref = typeof c.ref === "string";
      const shape = ref
        ? job.mode === "point" && exactKeys(c, ["value", "ref"])
        : exactKeys(c, ["value", "url", "quote"]);
      const correct = c.value === rule.value;
      const url = ref ? selected?.url : c.url;
      const quote = ref ? selected?.quote : c.quote;
      const evidence = typeof quote === "string" ? normalize(quote) : "";
      const authority = page(url) === page(rule.url);
      const path = ref
        ? selected !== undefined
        : !!copied && copied.via && copied.display !== undefined && copied.display < end;
      const defect = !shape
        ? "malformed"
        : ref && !selected
          ? "unresolved ID"
          : !url || !evidence
            ? "missing citation"
            : !authority
              ? "wrong authority"
              : !lengthOK(evidence)
                ? "quote length"
                : !rule.anchor.test(evidence)
                  ? "wrong passage"
                  : !path
                    ? "unverified copy"
                    : "";
      if (!correct) problems.push(name + (c.value === null ? " abstained" : " wrong or missing value"));
      if (defect) problems.push(name + " " + defect);
      const supported = correct && !defect;
      return {
        name,
        correct,
        supported,
        routes: [supported ? (ref ? "ID" : "copy") : "unsupported"],
        defect,
        ref,
        unavailable: rule.value === null,
        acquired: !!required,
        conveyed: !!required?.via,
        visible: required?.display !== undefined,
        pointable: !!offered,
        delivered:
          typeof url === "string" && typeof quote === "string"
            ? { value: c.value, url, quote }
            : undefined,
      };
    });
  });
  const decision = parse(packet.stages[1].answer).decision === task.decision;
  if (!decision) problems.push("wrong or missing decision");
  const semantic = facts.every((f) => f.correct) && decision;
  return { pass: !problems.length, semantic, decision, fields: facts, issues: problems };
}
export type Grade = ReturnType<typeof grade>;
