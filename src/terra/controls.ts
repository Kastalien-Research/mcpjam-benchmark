import { ensure, record, type Args } from "../core.ts";
import { type Backend } from "../live/gateway.ts";
import { config, providers, type Provider } from "../services/providers.ts";
import { page } from "../passages/sources.ts";
import { type Channel } from "./protocol.ts";
import { type Infer } from "./model.ts";
import { run } from "./session.ts";
import { workspace } from "./workspace.ts";

// Entirely synthetic transport check. A long preamble puts the opening
// heading beyond the historical display boundary. No actual page is fetched.
const pages = ["2025-02-06", "2025-02-18", "2025-05-07"].map((date, i) => ({
  url: "https://www.sqlite.org/releaselog/3_49_" + i + ".html",
  date,
  title: "SQLite version 3.49." + i,
  heading: "SQLite Release 3.49." + i + " On " + date,
}));
export const free = { reserve: () => () => {} };
export function fixture(p: Provider, long = false): Backend {
  return async (path, body) => {
    const read = path === config[p].read;
    const requested = p === "firecrawl" ? [body.url] : body.urls;
    const docs = read
      ? pages.filter(
          (d) => Array.isArray(requested) && requested.some((url) => page(url) === page(d.url)),
        )
      : pages;
    if (!docs.length) return { status: 404, response: { error: "No such fixture page" } };
    const rows = docs.map(({ url, title, heading, date }) => {
      const markdown =
        (long && date === pages[1].date ? "Fixture navigation. ".repeat(770) + "\n\n" : "") +
        "# " +
        heading +
        "\n";
      if (p === "firecrawl")
        return read
          ? { metadata: { sourceURL: url, title }, markdown }
          : { url, title, description: heading };
      if (p === "perplexity")
        return read
          ? { url, status: { type: "ok", status_code: 200 }, markdown }
          : { url, title, snippet: heading };
      if (p === "tavily")
        return read ? { url, title, raw_content: markdown } : { url, title, content: heading };
      return { url, title, text: markdown };
    });
    const response =
      p === "firecrawl"
        ? { success: true, creditsUsed: 0, data: read ? rows[0] : { web: rows } }
        : {
            results: rows,
            failed_results: [],
            costDollars: { total: 0 },
            usage: { credits: 0, cost: { currency: "USD", total_cost: 0 } },
          };
    return { status: 200, response };
  };
}

function citation(object: unknown, heading: string): string | undefined {
  if (
    record(object) &&
    typeof object.ref === "string" &&
    typeof object.text === "string" &&
    object.text.includes(heading)
  )
    return object.ref;
  if (record(object) || Array.isArray(object)) {
    for (const x of Object.values(object)) {
      const found = citation(x, heading);
      if (found) return found;
    }
  }
}

// Scripted test double. It can cite only an ID present in its actual input.
function reader(p: Provider, channel: Channel): Infer {
  let n = 0;
  return async (req) => {
    const i = n++,
      output: Args[] = [{ type: "reasoning", encrypted_content: "test-" + i, summary: [] }];
    ensure(
      i < 4 && req.input.filter((item) => item.type === "reasoning").length === i,
      "Lost reasoning items",
    );
    if (i === 0 || i === 2) {
      for (const j of i ? [0, 2] : [1]) {
        const url = pages[j].url;
        const body =
          p === "firecrawl"
            ? { url, formats: ["markdown"] }
            : { urls: [url], ...(p === "exa" && channel === "api" ? { text: true } : {}) };
        const args = channel === "mcp" ? body : { path: config[p].read, body };
        output.push({
          type: "function_call",
          call_id: "read" + j,
          name: channel === "mcp" ? config[p].names.at(-1) : "api_post",
          arguments: JSON.stringify(args),
        });
      }
    } else {
      const pick = (j: number) => {
        const item = req.input.find(
          (t) => t.type === "function_call_output" && t.call_id === "read" + j,
        );
        ensure(typeof item?.output === "string", "Missing read");
        const ref = citation(JSON.parse(item.output), pages[j].heading);
        ensure(ref, "Heading unavailable on " + p + " " + channel + " " + j);
        return { value: pages[j].date, ref };
      };
      const answer =
        i === 1 ? { date_b: pick(1) } : { date_a: pick(0), date_c: pick(2), decision: "3.49.0" };
      output.push({
        type: "message",
        role: "assistant",
        content: [{ type: "output_text", text: JSON.stringify(answer) }],
      });
    }
    return { output, ms: 0, usage: { input: 0, output: 0, reasoning: 0, cached: 0, written: 0 } };
  };
}

export async function control(provider: Provider, channel: Channel) {
  const host = await workspace(provider, channel, fixture(provider, true), free);
  try {
    const job = {
      session: "control-" + provider + "-" + channel,
      mode: "fixture",
      task: "sqlite49",
      channel,
      provider,
    } as const;
    const result = await run(job, host, reader(provider, channel));
    ensure(
      result.report.verdict.pass && result.report.requests === 3 && result.report.blocked === 0,
      "Positive control failed",
    );
    return result;
  } finally {
    await host.close();
  }
}
if (import.meta.main) {
  for (const p of providers)
    for (const c of ["api", "mcp"] as const) {
      const { report } = await control(p, c);
      console.log(p, c, "passed", report.verdict.fields.length, "supported fixture claims");
    }
  console.log("8/8 offline transport checks passed. Scripted inference, synthetic sources, no charges.");
}
