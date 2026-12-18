import { digest, ensure, record, type Args } from "../core.ts";
import { authority, tableA } from "./bls.ts";
import { fresh, type FreshTask } from "../passages/fresh.ts";
import { derive } from "../passages/derive.ts";
import type { Provider } from "../services/providers.ts";
import { entries } from "../services/meter.ts";
import { sourceURL } from "../services/study.ts";
import type { Exchange } from "../live/gateway.ts";
import { project, sections, type Evidence, type Delivery } from "./evidence.ts";
import { brief, type Channel, parseAnswer, type Stage } from "./protocol.ts";

export type Action = {
  callId: string;
  name: string;
  args: Args;
  exchanges: Exchange[];
  reply?: unknown;
  computation?: string;
  error?: string;
  ms: number;
};
export type Receipt = Evidence & { callId: string; deliveryHash: string; upstream: unknown[] };
export type Submission = { answer: string; end: number };

export function present(p: Provider, channel: Channel, session: string, a: Action) {
  const output: Args = {};
  const sources: Delivery[] = [];
  if (a.error) output.error = a.error;
  if (a.computation !== undefined) output.workspace = a.computation;
  if (channel === "api") {
    ensure(a.reply === undefined, "Foreign server result on API path");
    for (const e of a.exchanges)
      sources.push({ source: { kind: "api", result: e.response }, failed: e.status !== 200 });
  } else if (a.reply !== undefined) {
    ensure(a.name !== "execute_js" && record(a.reply), "Unexpected server result");
    sources.push({ source: { kind: "mcp", result: a.reply }, failed: !!a.reply.isError });
  } else ensure(a.exchanges.length === 0, "MCP call missing native response");

  const group = sources.map((d, i) => project(p, digest([session, a.callId, i]), d));
  output.results = group.map((r) => r.output);
  const body = JSON.stringify(output);
  const deliveryHash = digest(body);
  // The observer alone sees the original upstream records. Never add facts,
  // source URLs or identifiers from that privileged view to a model message.
  const receipts: Receipt[] = [];
  for (const [i, g] of group.entries()) {
    const exchanges = channel === "api" ? [a.exchanges[i]] : a.exchanges;
    const upstream = exchanges.flatMap((e) => (e.status === 200 ? entries(p, e.path, e.response) : []));
    for (const card of g.cards) receipts.push({ ...card, callId: a.callId, deliveryHash, upstream });
  }
  return { body, deliveryHash, receipts };
}

// Frozen, reviewed fragments from the specified releases. These apply to
// decoded source fields, never to a serialized reply or concatenated hits.
const headings: Record<FreshTask, Record<string, string[]>> = {
  sqlite43: {
    date_a: ["SQLite Release 3.43.0 On 2023-08-24"],
    date_b: ["SQLite Release 3.43.1 On 2023-09-11"],
    date_c: ["SQLite Release 3.43.2 On 2023-10-10"],
  },
  sqlite49: {
    date_a: ["SQLite Release 3.49.0 On 2025-02-06"],
    date_b: ["SQLite Release 3.49.1 On 2025-02-18"],
    date_c: ["SQLite Release 3.49.2 On 2025-05-07"],
  },
  python39: {
    shipped: ["Release date: Sept. 6, 2022", "Release date: September 6, 2022"],
    last_date: ["Release date: May 17, 2022"],
    last_version: ["3.9.13 was the last full bugfix release of Python 3.9 with binary installers"],
  },
  python312: {
    shipped: ["Release date: Oct. 9, 2025", "Release date: October 9, 2025"],
    last_date: ["Release date: April 8, 2025"],
    last_version: ["3.12.10 was the last full bugfix release of Python 3.12 with binary installers"],
  },
  node22: {
    first_status: ["2024-09-17, Version 22.9.0 (Current)"],
    status: ["2024-12-03, Version 22.12.0 'Jod' (LTS)", "2024-12-03, Version 22.12.0 Jod (LTS)"],
  },
  node24: {
    first_status: ["2025-09-25, Version 24.9.0 (Current)"],
    status: ["2025-10-28, Version 24.11.0 'Krypton' (LTS)", "2025-10-28, Version 24.11.0 Krypton (LTS)"],
  },
  employment: {
    august: ["unemployment rate, at 4.3 percent", "unemployment rate at 4.3 percent"],
    december: ["unemployment rate, at 4.4 percent", "unemployment rate at 4.4 percent"],
    october: [
      "household survey data were not collected for October 2025",
      "household survey data for October 2025 were not collected",
    ],
  },
  prices: {
    september: ["all items index increased 3.0 percent before seasonal adjustment"],
    october: ["BLS did not collect survey data for October 2025"],
    november: ["all items index increased 2.7 percent before seasonal adjustment"],
  },
};
export function markers(task: FreshTask, key: string) {
  return headings[task][key === "codename" ? "status" : key];
}

function words(value: string, task: FreshTask) {
  let s = value
    .replaceAll("‘", "'")
    .replaceAll("’", "'")
    .replaceAll("**Release date:**", "Release date:")
    .replaceAll("**Release Date:**", "Release Date:")
    .replaceAll("_bugfix release_", "bugfix release")
    .replaceAll("*bugfix release*", "bugfix release");
  if (task === "python312" || task === "python39") {
    for (const v of ["3.9.13", "3.12.10"]) s = s.replaceAll("**Python " + v + "**", "Python " + v);
  }
  // Only token boundaries on already-decoded text. Preserve literal escapes,
  // internal punctuation and all numeric signs. Box layout is BLS-specific.
  s = s.toLowerCase().split(/\s+/u).join(" ");
  return task === "employment" ? s.replaceAll(" | | ", " ") : s;
}
// Secondary sensitivity analysis only. A status can be established
// without a release date or a codename. The codename still needs its own
// full witness. Exclude SQLite headings about changes in a prior patch.
const alternateHeadings: Record<string, Record<string, string>> = {
  employment: { december: "unemployment rate (4.4 percent) changed little in December" },
  node22: { first_status: "Node.js 22.9.0 (Current)", status: "Node.js 22.12.0 (LTS)" },
  node24: { first_status: "Node.js 24.9.0 (Current)", status: "Node.js 24.11.0 (LTS)" },
  sqlite49: {
    date_b: "Changes in this specific patch release, version 3.49.1 (2025-02-18)",
    date_c: "Changes in this specific patch release, version 3.49.2 (2025-05-07)",
  },
  sqlite43: {
    date_b: "Changes in this specific patch release, version 3.43.1 (2023-09-11)",
    date_c: "Changes in this specific patch release, version 3.43.2 (2023-10-10)",
  },
};
export function support(task: FreshTask, key: string, s: string, review = false, required?: string) {
  const text = words(s, task);
  const alternate = review && alternateHeadings[task]?.[key];
  const accepted = markers(task, key);
  for (const candidate of alternate ? [...accepted, alternate] : accepted) {
    if (required && candidate !== required) continue;
    const marker = candidate.toLowerCase();
    let pos = text.indexOf(marker);
    while (pos >= 0) {
      const before = text[pos - 1] ?? "",
        after = text[pos + marker.length] ?? "";
      if (!/[\p{L}\p{N}_]/u.test(before) && !/[\p{L}\p{N}_]/u.test(after)) return candidate;
      pos = text.indexOf(marker, pos + 1);
    }
  }
  if (review && task === "employment" && key === "december") {
    const table = tableA(s);
    if (table && (!required || table === required)) return table;
  }
}

function check(
  p: Provider,
  task: FreshTask,
  key: string,
  url: string,
  r: Receipt | undefined,
  review: boolean,
) {
  if (!r) return { defect: "missing, unknown or late reference" };
  if (!authority(url, review) || authority(r.url, review) !== authority(url, review))
    return { defect: "wrong source" };
  const fragment = support(task, key, r.text, review);
  if (!fragment) return { defect: "passage does not establish this fact" };
  // Require the same accepted fragment from a single field of the same page.
  const source = r.upstream.find(
    (item) =>
      authority(sourceURL(item), review) === authority(url, review) &&
      sections(p, item).some(
        (section) => support(task, key, section, review, review ? fragment : undefined) === fragment,
      ),
  );
  if (!source) return { defect: "no matching upstream record" };
  return { defect: "", fragment, sourceHash: digest(source) };
}

export function grade(
  p: Provider,
  task: FreshTask,
  delivered: Receipt[][],
  submissions: Submission[],
  review = false,
) {
  ensure(
    submissions.length === 2 &&
      submissions[0].end <= submissions[1].end &&
      submissions[1].end === delivered.length,
    "Incomplete or inconsistent submission history",
  );
  const values: Record<string, unknown> = {};
  const fields = ([0, 1] as Stage[]).flatMap((stage) => {
    const { answer, end } = submissions[stage];
    ensure(Number.isSafeInteger(end) && end >= 0, "Invalid submission deadline");
    const book = new Map<string, Receipt>();
    for (const r of delivered.slice(0, end).flat()) {
      ensure(!book.has(r.ref), "Duplicate evidence reference");
      book.set(r.ref, r);
    }
    const parsed = parseAnswer(task, stage, answer);
    return Object.entries(brief(task, stage).facts).map(([key, rule]) => {
      const c = parsed.claims[key],
        r = c.ref ? book.get(c.ref) : undefined;
      const result = check(p, task, key, rule.url, r, review);
      const correct = c.value === rule.value;
      values[key] = c.value;
      return {
        stage,
        key,
        value: c.value,
        correct,
        supported: correct && !result.defect,
        reason: !correct ? "incorrect or missing value" : result.defect,
        ref: c.ref,
        ...(r
          ? {
              url: r.url,
              path: r.path,
              offset: r.offset,
              deliveryHash: r.deliveryHash,
              passageHash: digest(r.text),
            }
          : {}),
        ...result,
      };
    });
  });
  const submitted = parseAnswer(task, 1, submissions[1].answer).decision;
  const expected = fresh[task].decision;
  const derived = derive(task, values);
  const decision = submitted === expected;
  const verified = fields.every((f) => f.supported);
  const correct = decision && fields.every((f) => f.correct);
  return {
    fields,
    submitted,
    expected,
    derived,
    decision,
    correct,
    verified,
    pass: verified && decision,
  };
}
