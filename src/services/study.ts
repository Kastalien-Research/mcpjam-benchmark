import { current, firstCap, inferenceCap, limits, rates, requestsPerTrial } from "../budget.ts";
import { bytes, digest, ensure, record, shuffled, type Args } from "../core.ts";
import type { Exchange } from "../live/gateway.ts";
import { isLabel } from "../local.ts";
import type { Hit } from "../passages/index.ts";
import type { Job } from "../passages/plan.ts";
import type { Study } from "../passages/record.ts";
import { page } from "../passages/sources.ts";
import { designHash, prompts, requiresSearch, type Task } from "../passages/tasks.ts";
import { freshNames } from "../passages/fresh.ts";
import { authorize, entries, maxRequest } from "./meter.ts";
import { config, providers, type Provider } from "./providers.ts";

const policy = [
  "Up to eight underlying requests per job including retries. Single-query web search up to 10 results per call and ordinary page reads of up to 3 HTTPS URLs per call.",
  "Only read Python.org download release pages, English Node.js blog releases, SQLite release logs or BLS archived news releases. No paid extras, generated answers, summaries, deep search, subpages, media, actions, criteria, or scrapeOptions. Firecrawl page reads use markdown. Tavily allows basic or advanced. Exa allows auto, lite, fast or instant.",
  "Each action displays up to 12,288 UTF-8 bytes. Use your private JS workspace to inspect longer results. Reusing an earlier result is allowed.",
].join(" ");
const constraint =
  "For this audit, make at least one successful web search before your first answer. On every web search throughout the job, restrict the search to nodejs.org alone using a native domain allowlist. A site: term alone is insufficient. You may also read individual release pages. ";
const controls: Record<Provider, string> = {
  exa: "includeDomains",
  firecrawl: "includeDomains",
  tavily: "include_domains",
  perplexity: "search_domain_filter",
};
export function restricted(p: Provider, body: Args) {
  const hosts = body[controls[p]];
  return (
    Array.isArray(hosts) &&
    hosts.length === 1 &&
    typeof hosts[0] === "string" &&
    hosts[0].toLowerCase() === "nodejs.org"
  );
}
export function sourceURL(item: unknown): string {
  if (!record(item)) return "";
  const m = record(item.metadata) ? item.metadata : {};
  const u = item.url ?? m.sourceURL ?? m.url;
  return typeof u === "string" ? u : "";
}
export function serviceHits(p: Provider): Study["hits"] {
  return (span, exchanges, wire) => {
    const result: Hit[] = [];
    let reply: string | undefined;
    if (span.wire[1] > span.wire[0]) {
      const r = wire[span.wire[0]].reply;
      ensure(record(r) && Array.isArray(r.content), "Missing server text");
      reply = r.content.map((c) => c.text).join("\n");
    }
    for (let exchange = span.exchanges[0]; exchange < span.exchanges[1]; exchange++) {
      const e = exchanges[exchange];
      if (e.status !== 200) continue;
      for (const [hit, item] of entries(p, e.path, e.response).entries()) {
        const url = sourceURL(item);
        if (!record(item) || !page(url)) continue;
        // Never accept a generated answer, a stand-alone metadata date, a request URL,
        // or text joined across results as if it were a passage from this source.
        const fields =
          p === "exa"
            ? [item.title, item.text, item.highlights]
            : p === "tavily"
              ? [item.title, item.content, item.raw_content]
              : p === "perplexity"
                ? [item.title, item.snippet, item.markdown, item.highlights]
                : [item.title, item.description, item.markdown];
        const sections = fields.flat().filter((s): s is string => typeof s === "string" && !!s.trim());
        result.push({ url, exchange, hit, hash: digest(item), sections, reply });
      }
    }
    return result;
  };
}

export type PairJob = Job & { provider: Provider };
export function study(job: PairJob): Study {
  const p = job.provider,
    workspace = config[p];
  const [opening, followup] = prompts(job.task, "plain");
  const items = (e: Exchange) => (e.status === 200 ? entries(p, e.path, e.response) : []);
  return {
    provider: p,
    workspace,
    policy,
    questions: [(requiresSearch(job.task) ? constraint : "") + opening, followup],
    hits: serviceHits(p),
    items,
    reserve: (e) => authorize(p, e.path, e.body),
    requestCap: maxRequest[p],
    describe(e) {
      const search = e.path === workspace.search;
      return {
        operation: search ? "search" : e.path === workspace.read ? "read" : "other",
        domainRestricted: search && restricted(p, e.body),
        outsideDomain:
          requiresSearch(job.task) && search
            ? items(e).filter((r) => {
                try {
                  return !/(^|\.)nodejs\.org$/.test(new URL(sourceURL(r)).hostname);
                } catch {
                  return true;
                }
              }).length
            : 0,
        bytes: bytes(JSON.stringify(e.response)),
      };
    },
    check(pages, openingEnd) {
      for (const { info } of pages)
        ensure(
          info &&
            ["search", "read", "other"].includes(info.operation) &&
            typeof info.domainRestricted === "boolean" &&
            Number.isSafeInteger(info.outsideDomain) &&
            info.outsideDomain >= 0 &&
            Number.isSafeInteger(info.bytes) &&
            info.bytes >= 0,
          "Missing request diagnostics",
        );
      if (!requiresSearch(job.task)) return [];
      const searches = pages.filter((r) => r.info?.operation === "search" && r.basis !== "blocked");
      const valid = pages
        .slice(0, openingEnd)
        .some((r) => r.status === 200 && r.info?.operation === "search" && r.info.domainRestricted);
      const issues: string[] = [];
      if (!valid) issues.push("no successful domain-restricted opening search");
      if (searches.some((r) => !r.info?.domainRestricted))
        issues.push("web search without required domain restriction");
      return issues;
    },
  };
}

export const measuredSuites: Record<string, Task[]> = {
  "measured-pilot": ["runtime", "gap"],
  "measured-control": ["runtime", "repair", "registry", "gap"],
  ...Object.fromEntries(freshNames.map((task) => ["fresh-" + task, [task]])),
};
export const suites: Record<string, Task[]> = {
  pilot: ["twins"], // Development only
  releases: ["runtime", "repair"],
  filter: ["runtime"], // Repeat only the pair affected by the local highlights denial.
  audits: ["registry", "gap"],
  check: ["runtime", "gap"], // Separate clean reproduction
  ...measuredSuites,
};
export function design(label: string, suite: string, round: number, seed: string) {
  const measured = Object.hasOwn(measuredSuites, suite);
  ensure(
    isLabel(label) &&
      isLabel(seed) &&
      Object.hasOwn(suites, suite) &&
      Number.isInteger(round) &&
      round >= 1 &&
      round <= (suite === "measured-pilot" ? 1 : suite.startsWith("fresh-") ? 2 : 3),
    "Unknown suite, invalid round, or unsafe seed or label",
  );
  const pairs = suites[suite].flatMap((task) =>
    providers
      .filter((p) => (suite !== "filter" && !suite.startsWith("measured-")) || p === "firecrawl")
      .map((provider) => ({ provider, task })),
  );
  const jobs: PairJob[] = [];
  for (const { provider, task } of shuffled(pairs, seed + suite + round)) {
    const channels = shuffled(["api", "mcp"] as const, seed + provider + task);
    if (round % 2 === 0) channels.reverse();
    for (const channel of channels)
      jobs.push({
        id: [provider, task, channel].join("-"),
        provider,
        task,
        channel,
        model: current,
        mode: "plain",
        ...(suite === "pilot" ? {} : { markdownEmphasis: true as const }),
        ...(measured ? { measured: true as const, literalCopies: true as const } : {}),
        cap: inferenceCap(current) + requestsPerTrial * maxRequest[provider],
      });
  }
  // Pooled headroom for unpriced counts, retained separately from the
  // original per-job limits on inference and retrieval.
  const cap = jobs.reduce((s, j) => s + j.cap, 0) + (measured ? jobs.length * 150_000_000 : 0);
  ensure(cap <= firstCap, "Batch exceeds ceiling");
  return {
    label,
    suite,
    round,
    seed,
    jobs,
    cap,
    rates,
    limits,
    packages: providers.map((p) => [config[p].packageName, config[p].version]),
    study: digest([
      designHash(measured ? suites[suite] : undefined),
      policy,
      constraint,
      controls,
      maxRequest,
      config,
      jobs.map((j) => study(j).questions),
    ]),
  };
}

export function paired(job: Job): PairJob {
  ensure(
    "provider" in job && providers.some((p) => p === job.provider) && job.mode === "plain",
    "Missing service or wrong format",
  );
  return job as PairJob;
}
export const experiment = { design, spec: (job: Job) => study(paired(job)) };
