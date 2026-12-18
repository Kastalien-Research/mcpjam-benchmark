import { digest, ensure, record, type Args } from "../core.ts";
import { type Provider } from "../services/providers.ts";
import { sourceURL } from "../services/study.ts";
import { decode } from "./protocol.ts";
import { isDeepStrictEqual as same } from "node:util";

export type Evidence = {
  ref: string;
  url: string;
  text: string;
  path: (string | number)[];
  offset: number;
};
export type Source = { kind: "api" | "mcp"; result: unknown };
export type Delivery = { source: Source; failed?: boolean };

// Decode only an actual complete JSON value at a known protocol boundary.
// A literal backslash in document text remains a literal backslash.
export function content(reply: unknown) {
  ensure(record(reply) && Array.isArray(reply.content), "Missing native MCP reply");
  const blocks: unknown[] = reply.content.map((block) => {
    if (!record(block) || block.type !== "text" || typeof block.text !== "string") return block;
    const t = block.text.trimStart();
    if (t.startsWith("{") || t.startsWith("[")) {
      try {
        return decode(block.text);
      } catch {
        /* An opaque text block stays text. */
      }
    }
    return block.text;
  });
  const structured = reply.structuredContent;
  if (structured === undefined) return { representation: "content", value: blocks };
  if (blocks.length === 1) {
    const first = blocks[0];
    if (same(first, structured) || same({ results: first }, structured))
      return { representation: "structured", value: structured };
    // Some packages add non-duplicate metadata to their text JSON.
    if (
      record(structured) &&
      record(first) &&
      Object.keys(structured).every((k) => same(structured[k], first[k]))
    ) {
      const extra = Object.fromEntries(
        Object.entries(first).filter(([k]) => !Object.hasOwn(structured, k)),
      );
      return { representation: "structured+extras", value: structured, extra };
    }
  }
  return { representation: "both", value: structured, extra: blocks };
}

const fieldNames: Record<Provider, string[]> = {
  firecrawl: ["title", "description", "markdown"],
  exa: ["title", "text", "highlights"],
  tavily: ["title", "content", "raw_content"],
  perplexity: ["title", "snippet", "markdown", "highlights"],
};
export function sections(p: Provider, item: unknown): string[] {
  if (!record(item)) return [];
  return fieldNames[p]
    .flatMap((k) => (Array.isArray(item[k]) ? item[k] : [item[k]]))
    .filter((s): s is string => typeof s === "string");
}

// Text-only tools publish document headers. Delimit each record BEFORE
// seeking a passage. URLs in the prose or a different result grant no support.
// The original bytes are preserved by concatenating the blocks in order.
export function textRecords(p: Provider, s: string) {
  const headers: { start: number; url: string }[] = [];
  let pos = 0;
  let heading: number | undefined;
  for (const line of s.split("\n")) {
    const trimmed = line.trim();
    let candidate = trimmed;
    const numbered = trimmed.indexOf(". **");
    const title =
      (p === "perplexity" && numbered > 0 && Number.isInteger(Number(trimmed.slice(0, numbered)))) ||
      ((p === "tavily" || p === "exa") && trimmed.startsWith("Title: ")) ||
      (p === "exa" && trimmed.startsWith("# "));
    if (title) heading = pos;
    if (p === "perplexity") {
      const mark = trimmed.indexOf(". URL: ");
      if (mark > 0 && Number.isSafeInteger(Number(trimmed.slice(0, mark))))
        candidate = trimmed.slice(mark + 2);
    }
    if (candidate.startsWith("URL: ")) {
      const url = candidate.slice(5).trim();
      // An invalid URL also ends the preceding record.
      headers.push({
        start: heading ?? pos,
        url: URL.canParse(url) && url.startsWith("https://") ? url : "",
      });
    }
    if (!title && !(p === "tavily" && trimmed.startsWith("ID: "))) heading = undefined;
    pos += line.length + 1;
  }
  const list: { url: string; text: string }[] = [];
  if (!headers.length) return [{ url: "", text: s }];
  if (headers[0].start) list.push({ url: "", text: s.slice(0, headers[0].start) });
  for (const [i, h] of headers.entries())
    list.push({ url: h.url, text: s.slice(h.start, headers[i + 1]?.start) });
  return list;
}

// Project only what the selected interface returned. This function cannot see
// the private upstream trace, task, answer key, or an agent-authored JS result.
export function project(provider: Provider, scope: string, delivery: Delivery) {
  const { source, failed } = delivery;
  const cards: Evidence[] = [];
  const data =
    source.kind === "api" ? { representation: "api", value: source.result } : content(source.result);
  type Path = (string | number)[];
  function annotate(url: string, text: string, path: Path) {
    if (!url || !text.trim() || failed) return text;
    const parts: { ref: string; text: string }[] = [];
    let offset = 0;
    // Group natural paragraphs for readability. Never clip a paragraph or
    // discard whitespace. IDs bind the exact field, slice and document.
    while (offset < text.length) {
      const boundary = text.indexOf("\n\n", offset + 600);
      const end = boundary < 0 ? text.length : boundary + 2;
      const piece = text.slice(offset, end);
      const ref = "e" + digest([scope, path, url, offset, piece]).slice(0, 16);
      parts.push({ ref, text: piece });
      cards.push({ ref, url, path, offset, text: piece });
      offset = end;
    }
    return { passages: parts };
  }
  function doc(item: unknown, path: Path) {
    if (!record(item)) return item;
    const url = sourceURL(item);
    if (!url) return item;
    const out = { ...item };
    for (const k of fieldNames[provider]) {
      const value = item[k];
      if (typeof value === "string") out[k] = annotate(url, value, [...path, k]);
      if (Array.isArray(value))
        out[k] = value.map((v, i) => (typeof v === "string" ? annotate(url, v, [...path, k, i]) : v));
    }
    return out;
  }
  function render(value: unknown, path: Path): unknown {
    if (typeof value === "string") {
      const records = textRecords(provider, value);
      return {
        blocks: records.map(({ url, text }, i) => ({ url, body: annotate(url, text, [...path, i]) })),
      };
    }
    if (Array.isArray(value)) return value.map((v, i) => render(v, [...path, i]));
    if (!record(value)) return value;
    if (Array.isArray(value.results))
      return { ...value, results: value.results.map((v, i) => doc(v, [...path, "results", i])) };
    if (typeof value.results === "string")
      return { ...value, results: render(value.results, [...path, "results"]) };
    if (record(value.data)) {
      const d = value.data;
      if (Array.isArray(d.web))
        return {
          ...value,
          data: { ...d, web: d.web.map((v, i) => doc(v, [...path, "data", "web", i])) },
        };
      return { ...value, data: doc(d, [...path, "data"]) };
    }
    return doc(value, path);
  }
  const output: Args = { representation: data.representation, value: render(data.value, ["value"]) };
  if ("extra" in data)
    output.extra = data.representation === "both" ? render(data.extra, ["extra"]) : data.extra;
  if (failed) output.error = true;
  return { output, cards };
}
