import { digest, ensure, read, record, save, type Args } from "../core.ts";
import { config, type Provider } from "../services/providers.ts";
import { entries } from "../services/meter.ts";
import { sourceURL } from "../services/study.ts";
import { content, textRecords } from "../terra/evidence.ts";
import { present } from "../terra/judge.ts";
import type { Archive } from "../terra/archive.ts";
import { audit, type Trace } from "../terra/session.ts";

// The public reduction contains hashes of service identifiers, not the
// identifiers. A fresh private export must agree with each original trace.
export function archives() {
  return read<{ label: string; hash: string }[]>("evidence/terra/index.json").flatMap(
    ({ label, hash }) => {
      const a = read<Archive>("evidence/terra/" + label + ".json");
      ensure(digest(a) === hash, "Terra packet changed");
      return a.packets.filter((x) => x.report.mode === "live").map((packet) => ({ label, packet }));
    },
  );
}
function searches() {
  return archives().flatMap(({ packet, label }) => {
    const { provider: p, channel, session, traceHash } = packet.report;
    if (channel !== "mcp") return [];
    return packet.turns.flatMap((turn, t) =>
      turn.calls.flatMap((c, i) => {
        if (!c.requests.some((e) => e.status === 200 && e.path === config[p].search)) return [];
        ensure(c.requests.length === 1 && c.comparison, "Ambiguous search reply");
        return [
          {
            label,
            p,
            session,
            t,
            i,
            traceHash,
            tool: c.name,
            responseHash: c.requests[0].responseHash,
            apiHash: c.comparison.directHash,
            mcpHash: c.deliveryHash,
          },
        ];
      }),
    );
  });
}
function envelope(value: unknown): Args {
  if (Array.isArray(value) && value.length === 1) return envelope(value[0]);
  return record(value) ? value : {};
}
function urls(p: Provider, value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap((v) => urls(p, v));
  if (typeof value === "string")
    return textRecords(p, value)
      .map((row) => row.url)
      .filter(Boolean);
  if (!record(value)) return [];
  if (typeof value.url === "string") return value.url ? [value.url] : [];
  return ["results", "data", "web", "blocks"].flatMap((k) => urls(p, value[k]));
}
function id(p: Provider, value: unknown) {
  const row = envelope(value);
  const v = row[p === "exa" ? "requestId" : p === "tavily" ? "request_id" : "id"];
  return typeof v === "string" && v.length >= 12 ? digest(v) : null;
}
function score(value: unknown, position: number, url: string) {
  const rows = envelope(value).results;
  if (!Array.isArray(rows)) return null;
  const r = rows[position];
  return record(r) && r.url === url && typeof r.score === "number" ? r.score : null;
}
export function extract(root = "runs") {
  const traces = new Map<string, Trace>();
  const records = searches().map((link) => {
    const { label, session, p, t, i } = link;
    if (!traces.has(session)) {
      const { trace } = read<{ trace: Trace }>(root + "/" + label + "/" + session + ".json");
      ensure(audit(trace).traceHash === link.traceHash, "Unverified private history");
      traces.set(session, trace);
    }
    const action = traces.get(session)!.turns[t].actions[i];
    const upstream = action.exchanges[0].response;
    const wire = content(action.reply).value;
    const api = present(p, "api", session, {
      ...action,
      name: "api_post",
      reply: undefined,
      error: undefined,
    });
    const mcp = present(p, "mcp", session, action);
    ensure(
      digest(upstream) === link.responseHash &&
        api.deliveryHash === link.apiHash &&
        mcp.deliveryHash === link.mcpHash,
      "Unmatched evidence",
    );
    const views = [
      upstream,
      JSON.parse(api.body).results[0].value,
      wire,
      JSON.parse(mcp.body).results[0].value,
    ];
    const ids = views.map((v) => id(p, v));
    const lists = views.map((v) => urls(p, v));
    const hits = entries(p, config[p].search, upstream).map((x, j) => {
      const url = sourceURL(x);
      ensure(url && lists[0][j] === url, "Unmatched result");
      ensure(
        JSON.stringify(action.reply).includes(url) === (lists[2][j] === url) &&
          mcp.body.includes(url) === (lists[3][j] === url),
        "Inspect alternate URL representation",
      );
      return {
        urlHash: digest(url),
        urls: lists.map((rows) => (rows[j] === url ? digest(url) : null)),
        ...(p === "tavily" ? { scores: views.map((v) => score(v, j, url)) } : {}),
      };
    });
    // Absence from the typed envelope alone does not prove the value was erased.
    // Check the unparsed native reply and complete host text independently.
    const rawID = envelope(upstream)[p === "exa" ? "requestId" : p === "tavily" ? "request_id" : "id"];
    const native = JSON.stringify(action.reply);
    ensure(
      typeof rawID === "string" &&
        native.includes(rawID) === (ids[0] === ids[2]) &&
        mcp.body.includes(rawID) === (ids[0] === ids[3]),
      "Inspect alternate ID representation",
    );
    for (const hit of hits)
      if (hit.scores) {
        const s = String(hit.scores[0]);
        ensure(
          native.includes(s) === (hit.scores[2] === hit.scores[0]) &&
            mcp.body.includes(s) === (hit.scores[3] === hit.scores[0]),
          "Inspect alternate score representation",
        );
      }
    return { link, ids, hits };
  });
  return { records, seal: digest(records) };
}
export type Observed = ReturnType<typeof extract>;
export function replayFields(data: Observed) {
  ensure(
    digest(data.records) === data.seal && digest(data.records.map((r) => r.link)) === digest(searches()),
    "Wrong source calls",
  );
  type Row = {
    p: Provider;
    tool: string;
    calls: number;
    empty: number;
    ids: number[];
    hits: number;
    urls: number[];
    scores: number[];
  };
  const groups = new Map<string, Row>();
  const add = (s: number[], v: (number | string | null)[]) => {
    ensure(v.length === 4 && v[0] !== null && v[0] === v[1], "Unverified upstream or direct value");
    v.forEach((x, i) => {
      if (x === v[0]) s[i]++;
    });
  };
  for (const {
    link: { p, tool },
    ids,
    hits,
  } of data.records) {
    const zero = () => [0, 0, 0, 0];
    const row = groups.get(tool) ?? {
      p,
      tool,
      calls: 0,
      empty: 0,
      ids: zero(),
      hits: 0,
      urls: zero(),
      scores: zero(),
    };
    row.calls++;
    if (!hits.length) row.empty++;
    add(row.ids, ids);
    for (const hit of hits) {
      ensure(hit.urls[0] === hit.urlHash && !!hit.scores === (p === "tavily"), "Invalid result fields");
      row.hits++;
      add(row.urls, hit.urls);
      if (hit.scores) add(row.scores, hit.scores);
    }
    groups.set(tool, row);
  }
  return [...groups.values()].sort((a, b) => a.tool.localeCompare(b.tool));
}
if (import.meta.main) {
  const path = "evidence/comparison/fields.json";
  const data = process.argv[2] === "export" ? extract() : read<Observed>(path);
  console.log(replayFields(data));
  if (process.argv[2] === "export") save(path, data);
  if (process.argv[2] === "private")
    ensure(digest(data) === digest(extract()), "Private capture mismatch");
}
