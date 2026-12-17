import { digest, ensure, record, bytes, type Args } from "../core.ts";
import { normalize } from "../live/grade.ts";
import { python } from "../live/tasks.ts";
import type { Exchange } from "../live/gateway.ts";

export const origin = {
  revision: "d73599d42e2c17078f83b07994d8d5e9b91ab3ef",
  file: "src/tools/webSearchAdvanced.ts",
  sha256: "ce0daf88946990dbf094052353ca97491bc9e3a08c81fad6df3cf6ce389075f9",
  lines: [198, 199],
};
export const query = {
  query: "site:www.python.org/downloads/release/python-31211/ Python 3.12.11",
  type: "auto",
  numResults: 1,
  includeDomains: ["python.org"],
  contents: { text: { maxCharacters: 6000 }, context: { maxCharacters: 600 }, livecrawl: "fallback" },
};
export type Capture = { date: string; origin: typeof origin; exchange: Exchange; hash: string };

// Reproduce only the pinned formatter's context-present branch. Reject any
// response which would have activated its different fallback formatter.
export function historical(response: Args): string {
  ensure(typeof response.context === "string" && response.context.length > 0, "No combined context");
  return response.context;
}
export function fixture(capture: Capture) {
  const { exchange: e } = capture;
  ensure(
    digest(origin) === digest(capture.origin) &&
      e.path === "/search" &&
      digest(e.body) === digest(query) &&
      e.status === 200 &&
      capture.hash === digest(e.response),
    "Capture provenance mismatch",
  );
  const payload = e.response;
  ensure(
    record(payload) && Array.isArray(payload.results) && payload.results.length === 1,
    "Expected exactly one result",
  );
  const item = payload.results[0];
  ensure(
    record(item) && item.url === python && typeof item.text === "string",
    "Wrong page or missing text",
  );
  const compact = historical(payload),
    full = JSON.stringify(payload);
  ensure(bytes(full) < 24_576, "Response exceeds replay limit");
  const plain = normalize(item.text),
    short = normalize(compact);
  const next = /has been superseded by python (3\.12\.\d+)/.exec(plain)?.[1];
  ensure(
    next && short.includes("has been superseded by python " + next),
    "Supersession unavailable as control",
  );
  const release = /release date\s*:\s*june 3, 2025/;
  ensure(release.test(plain) && release.test(short), "Opening unavailable in one arm");
  const installer =
    /python 3\.12\.10 was the last full bugfix release of python 3\.12 with binary installers/;
  ensure(installer.test(plain), "Installer evidence missing in full payload");
  ensure(
    !short.includes("3.12.10") && !short.includes("binary installers"),
    "Detail leaks into compact view",
  );
  return { full, compact, next, hash: capture.hash };
}
export type Fixture = ReturnType<typeof fixture>;
