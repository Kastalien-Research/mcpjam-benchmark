import { visible } from "../agent.ts";
import { bytes, digest, ensure, record } from "../core.ts";
import type { Exchange, Wire } from "../live/gateway.ts";
import type { Span } from "../live/trial.ts";
import { page } from "./sources.ts";

export const maxDisplay = 12288;
export const wordLimit = 52;
export type Hit = {
  exchange: number;
  hit: number;
  url: string;
  hash: string;
  sections: string[];
  reply?: string;
};
export type Passage = {
  id: string;
  exchange: number;
  hit: number;
  hash: string;
  url: string;
  quote: string;
  action: number;
};
export type Render = {
  text: string;
  clean: string;
  rows: Passage[];
  overhead: number;
  lostBytes: number;
};

export function hitsFor(span: Span, exchanges: Exchange[], wire: Wire[]) {
  const out: Hit[] = [];
  let reply: string | undefined;
  if (span.wire[1] > span.wire[0]) {
    const r = wire[span.wire[0]].reply;
    ensure(record(r) && Array.isArray(r.content), "Unrecognized server response");
    reply = r.content.map((c) => c.text).join("\n");
  }
  for (let exchange = span.exchanges[0]; exchange < span.exchanges[1]; exchange++) {
    const { response, status } = exchanges[exchange];
    if (status !== 200 || !record(response) || !Array.isArray(response.results)) continue;
    for (const [hit, item] of response.results.entries()) {
      if (!record(item) || typeof item.url !== "string" || !page(item.url)) continue;
      const sections = [
        item.title,
        item.text,
        ...(Array.isArray(item.highlights) ? item.highlights : []),
      ].filter((s): s is string => typeof s === "string" && !!s.trim());
      out.push({ exchange, hit, hash: digest(item), url: item.url, sections, reply });
    }
  }
  return out;
}

// Break only on sentence and paragraph boundaries, preserving single line
// breaks in hard-wrapped reports. Do not consult a question or answer key.
export function passages(s: string) {
  return s
    .split(/\n[ \t]*\n+|(?<=[.!?])\s+/)
    .map((p) => p.trim().replace(/^#{1,6}\s+/, ""))
    .filter((q) => {
      const words = q.split(/\s+/).length;
      return q.length <= 520 && words >= 2 && words <= wordLimit && !/https?:\/\//i.test(q);
    });
}
export const quoted = (s: string) => JSON.stringify(s).slice(1, -1);
export function sources(text: string) {
  return [...text.matchAll(/https:\/\/[^\s<>"'\\)\]}]+/g)].map((m) => ({
    offset: m.index,
    url: page(m[0]),
  }));
}

export const idFor = (scope: string, row: Omit<Passage, "id">) =>
  "p" + digest([scope, row.exchange, row.hit, row.hash, row.url, row.quote, row.action]).slice(0, 6);

export function render(
  native: string,
  hits: Hit[],
  action: number,
  scope: string,
  issued: Set<string>,
  enabled = true,
): Render {
  const base = { text: native, clean: native, rows: [], overhead: 0, lostBytes: 0 };
  if (!enabled || !native) return base;
  const urls = sources(native);
  if (!urls.length) return base;
  const candidates = new Map<number, { len: number; row: Omit<Passage, "id"> }>();
  // Prefer the most recent result when the exact same passage reappears.
  for (const h of hits.toReversed()) {
    const key = page(h.url);
    if (!urls.some((u) => u.url === key)) continue;
    if (h.reply !== undefined && !sources(h.reply).some((u) => u.url === key)) continue;
    for (const quote of new Set(h.sections.flatMap(passages))) {
      const forms = new Set([quote, quoted(quote)]);
      if (h.reply !== undefined && ![...forms].some((q) => h.reply!.includes(q))) continue;
      for (const form of forms) {
        let pos = -1;
        while ((pos = native.indexOf(form, pos + 1)) !== -1) {
          // In a multi-page display never annotate a repeated sentence under
          // a different URL. Ambiguous layouts can use the copy fallback.
          const prior = urls.findLast((u) => u.offset < pos);
          if ((prior?.url ?? (urls.every((u) => u.url === key) ? key : "")) !== key) continue;
          if ((candidates.get(pos)?.len ?? 0) >= form.length) continue;
          const { url, hash, exchange, hit } = h;
          candidates.set(pos, { len: form.length, row: { url, hash, exchange, hit, quote, action } });
        }
      }
    }
  }
  if (!candidates.size) return base;
  const rows: Passage[] = [],
    added: { pos: number; marker: string }[] = [];
  let tagged = "",
    start = 0,
    overhead = 0;
  for (const [pos, { len, row }] of [...candidates].sort((a, b) => a[0] - b[0])) {
    if (pos < start) continue;
    const id = idFor(scope, row),
      marker = "[" + id + "] ";
    if (issued.has(id) || native.includes("[" + id + "]")) continue;
    const part = native.slice(start, pos) + marker + native.slice(pos, pos + len);
    // Do not issue a reference if adding its marker could clip its own text.
    if (bytes(tagged) + bytes(part) > maxDisplay - bytes("\n[output truncated by host]")) break;
    added.push({ pos: tagged.length + pos - start, marker });
    tagged += part;
    start = pos + len;
    issued.add(id);
    rows.push({ ...row, id });
    overhead += bytes(marker);
  }
  const text = visible(tagged + native.slice(start), maxDisplay);
  let clean = text;
  for (const { pos, marker } of added.toReversed()) {
    ensure(clean.slice(pos, pos + marker.length) === marker, "Lost reference label");
    clean = clean.slice(0, pos) + clean.slice(pos + marker.length);
  }
  const delivered = new Set(sources(clean).map((u) => u.url));
  if (rows.some((r) => !delivered.has(page(r.url)))) {
    // A program can put the URL after its passage. Never issue a marker
    // that would crowd its source out of the common display allowance.
    for (const r of rows) issued.delete(r.id);
    return base;
  }
  return { text, clean, rows, overhead, lostBytes: bytes(native) - bytes(clean) };
}
