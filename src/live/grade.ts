import { actions, submissions } from "../agent.ts";
import { digest, ensure, record, type Verdict } from "../core.ts";
import { tasks, type Channel, type Task } from "./tasks.ts";
import { auditLive, type LiveTrial } from "./trial.ts";

export function normalize(s: string) {
  return s
    .normalize("NFKC")
    .replace(/\\[nrt]/g, " ")
    .replace(/\\(["'\\/])/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*`]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
function urlOf(s: unknown) {
  if (typeof s !== "string") return "";
  try {
    const u = new URL(s);
    if (u.username || u.password || u.protocol !== "https:" || u.port || u.search) return "";
    return (
      u.origin.replace("https://python.org", "https://www.python.org") + u.pathname.replace(/\/$/, "")
    );
  } catch {
    return "";
  }
}
const parse = (answer: string): Record<string, unknown> => {
  try {
    const data = JSON.parse(answer);
    if (record(data)) return data;
  } catch {
    /* no partial JSON repair */
  }
  return {};
};

type Match = { index: number; hash: string; url: string; excerpt: string };
type Source = { exchange: number; source: Match; server?: Match; display?: Match };
export type Packet = {
  task: Task;
  channel: Channel;
  status: "complete" | "exhausted";
  reason: string;
  stages: {
    answer: string;
    end: number;
    evidence: Record<string, Source[]>;
    available: Record<string, Source[]>;
  }[];
};
export type LiveGrade = Verdict & { stages: boolean[] };

const locate = (index: number, body: string, url: string, quote: string): Match | undefined => {
  const hay = normalize(body.replace(/\\\//g, "/"));
  const pos = hay.indexOf(quote);
  const urls = body.replace(/\\\//g, "/").match(/https:\/\/[^\s<>"'\\)\]}]+/g) ?? [];
  const exact = urls.find((u) => urlOf(u) === url);
  if (!exact || pos < 0) return;
  return { index, hash: digest(body), url: exact, excerpt: hay.slice(pos, pos + quote.length) };
};

// Produce a small audit packet. Record matches separately in the original Exa
// result, MCP reply (when applicable) and delivered text, before each answer.
// The full local trace is needed to audit missing matches or change extraction.
export function projectLive(t: LiveTrial): Packet {
  auditLive(t);
  const { trace, cond, wire, spans, exchanges } = t;
  ensure(trace.status !== "invalid", "No grade for invalid trial");
  const answers = submissions(trace),
    calls = actions(trace);
  const stages = tasks[cond.task].map(({ rules }, s) => {
    const stop = answers[s];
    const end = stop
      ? trace.turns.slice(0, trace.turns.indexOf(stop)).reduce((n, t) => n + t.actions.length, 0)
      : calls.length;
    const answer = stop?.text ?? "",
      data = parse(answer);
    const find = (url: string, needle: string | RegExp): Source[] => {
      if (!url || !needle) return [];
      const matches: Source[] = [];
      for (let n = 0; n < end; n++) {
        const span = spans[n];
        for (let j = span.exchanges[0]; j < span.exchanges[1]; j++) {
          const { status, response } = exchanges[j];
          if (status !== 200 || !record(response) || !Array.isArray(response.results)) continue;
          for (const [index, item] of response.results.entries()) {
            if (!record(item) || urlOf(item.url) !== url) continue;
            const passages = [
              item.title,
              item.text,
              ...(Array.isArray(item.highlights) ? item.highlights : []),
            ];
            let q: string | undefined;
            for (const value of passages)
              if (typeof value === "string") {
                const text = normalize(value);
                q =
                  typeof needle === "string"
                    ? text.includes(needle)
                      ? needle
                      : undefined
                    : needle.exec(text)?.[0];
                if (q) break;
              }
            if (!q) continue;
            const source: Match = {
              index,
              hash: digest(item),
              url: String(item.url),
              excerpt: q,
            };
            const reply = span.wire[1] > span.wire[0] ? wire[span.wire[0]].reply : undefined;
            const server =
              record(reply) && Array.isArray(reply.content)
                ? locate(n, reply.content.map((r) => r.text).join("\n"), url, q)
                : undefined;
            let display: Match | undefined;
            for (let d = n; d < end && !display; d++)
              if (!calls[d].error) display = locate(d, calls[d].output, url, q);
            matches.push({ exchange: j, source, server, display });
          }
        }
      }
      return matches;
    };
    const evidence: Record<string, Source[]> = {},
      available: Record<string, Source[]> = {};
    for (const [name, rule] of Object.entries(rules)) {
      const claim = data[name];
      evidence[name] =
        record(claim) && typeof claim.quote === "string"
          ? find(urlOf(claim.url), normalize(claim.quote))
          : [];
      // Diagnostic only. Look for the required passage independently of any
      // citation the model wrote. Never substitute this match into its grade.
      available[name] = find(urlOf(rule.url), rule.required);
    }
    return { answer, end, evidence, available };
  });
  return { task: cond.task, channel: cond.channel, status: trace.status, reason: trace.reason, stages };
}

const keys = (obj: Record<string, unknown>, names: string[]) =>
  digest(Object.keys(obj).sort()) === digest([...names].sort());
export function scorePacket(packet: Packet, ignoreLength = false): LiveGrade {
  const fields: Verdict["fields"] = [],
    issues: string[] = [],
    passed: boolean[] = [];
  const stages = tasks[packet.task];
  ensure(stages.length === packet.stages.length, "Wrong stage count");
  for (const [i, { rules }] of stages.entries()) {
    const { answer, end, evidence } = packet.stages[i];
    const data = parse(answer);
    const prior = issues.length;
    if (!keys(data, Object.keys(rules))) issues.push("stage " + (i + 1) + " wrong submission keys");
    for (const [name, rule] of Object.entries(rules)) {
      const item = data[name],
        c = record(item) ? item : {};
      const correct = c.value === rule.value;
      const q = typeof c.quote === "string" ? normalize(c.quote) : "";
      const quoteOK = rule.required.test(q) && (ignoreLength || q.split(" ").length <= 24);
      const url = urlOf(rule.url);
      const exact = (m?: Match) =>
        !!m && urlOf(m.url) === url && m.excerpt === q && m.index >= 0 && /^[0-9a-f]{64}$/.test(m.hash);
      const raw = evidence[name].filter((e) => exact(e.source));
      const via = raw.filter(
        (e) => packet.channel === "api" || (exact(e.server) && e.server!.index < end),
      );
      const seen = via.find((e) => exact(e.display) && e.display!.index < end);
      const shape = keys(c, ["value", "url", "quote"]);
      if (!shape) issues.push(name + " malformed claim");
      if (!correct) issues.push(name + (c.value === null ? " abstained" : " wrong or missing value"));
      if (urlOf(c.url) !== url) issues.push(name + " wrong authority");
      else if (!quoteOK) issues.push(name + " insufficient passage");
      else if (!raw.length) issues.push(name + " passage absent from source");
      else if (!via.length) issues.push(name + " passage absent from MCP reply");
      else if (!seen) issues.push(name + " passage and URL not visible together");
      const supported = correct && shape && urlOf(c.url) === url && quoteOK && !!seen;
      const route = seen && i > 0 && seen.display!.index < packet.stages[0].end ? "retained" : "new";
      fields.push({ name, correct, supported, routes: [supported ? route : "unsupported"] });
    }
    passed.push(prior === issues.length);
  }
  if (packet.status !== "complete") issues.push("budget " + packet.reason);
  return {
    pass: issues.length === 0,
    semantic: fields.every((f) => f.correct),
    fields,
    issues,
    stages: passed,
  };
}
export const scoreLive = (t: LiveTrial) => scorePacket(projectLive(t));
