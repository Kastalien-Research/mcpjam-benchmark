import { join } from "node:path";
import { actions } from "../agent.ts";
import { digest, ensure, read, record } from "../core.ts";
import { findWitness, matchingText } from "../passages/grade.ts";
import { quoted, sources } from "../passages/index.ts";
import type { Raw, Result } from "../passages/record.ts";
import { page } from "../passages/sources.ts";
import { jobCase } from "../passages/tasks.ts";
import { auditWorkflow } from "../passages/trial.ts";
import { paired, study } from "./study.ts";
import type { Observation } from "./metrics.ts";

const words = (text: string) => text.match(/[\p{L}\p{N}]+/gu) ?? [];
export function windows(sections: string[]) {
  const [longest] = sections
    .map((s, index) => ({ index, tokens: words(s) }))
    .sort((a, b) => b.tokens.length - a.tokens.length);
  const tokens = longest?.tokens;
  if (!tokens || tokens.length < 60) return [];
  const offsets = [0, Math.floor((tokens.length - 12) / 2), tokens.length - 12];
  return offsets.map((offset, i) => ({
    index: longest.index,
    point: ["start", "middle", "end"][i],
    fragment: tokens.slice(offset, offset + 12).join(" "),
  }));
}

// One hit at a time. Compare the same upstream document to the MCP reply
// before any host processing, structured content, and this action's display.
function probes({ job, entry, label }: Result) {
  const { trial: t } = read<Raw>(join("runs", label, job.id + ".json"));
  ensure(entry.rawHash === digest(t), "Changed private observation");
  const j = paired(job),
    normalize = matchingText(job),
    task = jobCase(job.task);
  const { views } = auditWorkflow(job, label, t, study(j));
  const spans = t.spans.filter((_, i) => !actions(t.trace)[i].rejected);
  return views.flatMap((view, i) => {
    const n = spans[i].wire[0];
    if (!view.hits.length) return [];
    const reply = t.wire[n].reply;
    ensure(record(reply) && spans[i].wire[1] === n + 1, "Missing corresponding MCP reply");
    const structured =
      reply.structuredContent === undefined ? undefined : JSON.stringify(reply.structuredContent);
    const text = view.hits[0].reply!;
    const texts = [text, structured ?? "", view.clean];
    const forms = texts.map((s) => " " + words(normalize(s)).join(" ") + " ");
    const urls = texts.map((s) => new Set(sources(s).map((x) => x.url)));
    return view.hits.flatMap((h) => {
      const key = page(h.url);
      const base = { raw: entry.rawHash, wire: n, exchange: h.exchange, index: h.hit, hit: h.hash };
      const compare = (point: string, fragment: string, section?: string) => {
        // Markdown normalization across two hits can consume a cut-off link.
        // A byte-for-byte copy of the entire sampled section proves retention.
        const match = (k: number) =>
          section === undefined
            ? normalize(texts[k]).includes(fragment)
            : forms[k].includes(" " + fragment + " ") ||
              texts[k].includes(section) ||
              texts[k].includes(quoted(section));
        function state(k: number) {
          if (k === 1 && structured === undefined) return "absent";
          const url = urls[k].has(key);
          return match(k) ? (url ? "both" : "text") : url ? "url" : "neither";
        }
        return {
          ...base,
          point,
          fragment: digest(fragment),
          text: state(0),
          structured: state(1),
          display: state(2),
        };
      };
      const fields = Object.entries({ ...task.opening.facts, ...task.followup.facts });
      const anchors = fields.flatMap(([name, rule]) => {
        if (page(rule.url) !== key) return [];
        const witness = findWitness([{ ...view, hits: [h] }], rule.url, rule.anchor, normalize);
        if (!witness) return [];
        const item = compare("field/" + name, witness.quote);
        ensure((item.text === "both") === witness.via, "Text check mismatch");
        return [item];
      });
      return [
        ...anchors,
        ...windows(h.sections.map(normalize)).map((w) =>
          compare(w.point, w.fragment, h.sections[w.index]),
        ),
      ];
    });
  });
}
export type Checks = ReturnType<typeof probes>;
const eligible = (r: Observation) =>
  r.cohort === "main" || r.cohort === "fresh" || r.cohort === "measured-control";
export function compareReplies(rows: Result[], obs: Observation[]) {
  return rows.filter((r, i) => eligible(obs[i]) && r.job.channel === "mcp").flatMap(probes);
}
export function verifyReplies(rows: Result[], obs: Observation[], checks: Checks) {
  const map = new Map(rows.map((r, i) => [r.entry.rawHash, { ...r, observation: obs[i] }]));
  const used = new Set<string>(),
    windowKeys = new Map<string, Set<string>>();
  const states = ["both", "text", "url", "neither"];
  const records = checks.map((c) => {
    const src = map.get(c.raw);
    ensure(
      src && eligible(src.observation) && src.job.channel === "mcp",
      "Unmatched MCP evidence check",
    );
    const { entry: e, label, job } = src;
    const id = [c.raw, c.exchange, c.index].join("/");
    const span = e.spans.find((s) => s.wire[0] === c.wire && s.wire[1] === c.wire + 1);
    const k = id + "/" + c.point;
    ensure(
      !used.has(k) &&
        span &&
        span.exchanges[0] <= c.exchange &&
        c.exchange < span.exchanges[1] &&
        e.pages[c.exchange].status === 200 &&
        e.pages[c.exchange].hits[c.index] === c.hit &&
        /^[0-9a-f]{64}$/.test(c.fragment) &&
        states.includes(c.text) &&
        states.includes(c.display) &&
        (states.includes(c.structured) || c.structured === "absent"),
      "Invalid MCP check",
    );
    used.add(k);
    if (c.point.startsWith("field/")) {
      ensure(
        e.packet.stages.some((s) => Object.hasOwn(s.claims, c.point.slice(6))),
        "Unknown target",
      );
    } else {
      ensure(["start", "middle", "end"].includes(c.point), "Invalid location");
      if (!windowKeys.has(id)) windowKeys.set(id, new Set());
      windowKeys.get(id)!.add(c.point);
    }
    return {
      label,
      trial: job.id,
      provider: src.observation.provider,
      operation: e.pages[c.exchange].info!.operation,
      call: c.wire + 1,
      exchange: c.exchange + 1,
      hit: c.index + 1,
      point: c.point,
      text: c.text,
      structured: c.structured,
      display: c.display,
      replyHash: e.replies[c.wire],
      hitHash: c.hit,
      fragmentHash: c.fragment,
    };
  });
  ensure(
    [...windowKeys.values()].every((g) => g.size === 3),
    "Incomplete window sample",
  );
  return records;
}
