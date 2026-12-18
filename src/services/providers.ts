import { exaServer, exaTools, stdioServer, type PackageSpec } from "../live/gateway.ts";
import { apiNotes } from "../live/sandbox.ts";
import type { Workspace } from "../live/trial.ts";
import type { Secret } from "../credentials.ts";

export const providers = ["exa", "firecrawl", "tavily", "perplexity"] as const;
export type Provider = (typeof providers)[number];
const http =
  "Use synchronous post(path, body) for raw JSON. Return the URL together with the supporting passage so both are visible. ";
export type ProviderConfig = Workspace & {
  key: Secret;
  packageName: string;
  version: string;
  origin: string;
  search: string;
  read: string;
};
function pinned(spec: PackageSpec): Pick<Workspace, "start" | "names"> {
  return { names: spec.names, start: (meter) => stdioServer(meter, spec) };
}
export const config: Record<Provider, ProviderConfig> = {
  exa: {
    key: "EXA_API_KEY",
    packageName: "exa-mcp-server",
    version: "3.5.1",
    origin: "https://api.exa.ai",
    search: "/search",
    read: "/contents",
    names: exaTools,
    start: exaServer,
    notes: apiNotes,
  },
  firecrawl: {
    key: "FIRECRAWL_API_KEY",
    packageName: "firecrawl-mcp",
    version: "3.43.0",
    origin: "https://api.firecrawl.dev",
    search: "/v2/search",
    read: "/v2/scrape",
    ...pinned({
      entry: "firecrawl-mcp/dist/index.js",
      names: ["firecrawl_search", "firecrawl_scrape"],
      credential: "bearer",
      env: (base, nonce) => ({ FIRECRAWL_API_URL: base, FIRECRAWL_API_KEY: nonce }),
    }),
    notes:
      http +
      'Firecrawl POST /v2/search takes query (string), limit (1–10), includeDomains OR excludeDomains (array of hostnames), tbs, country, location. Use web results only, no scrapeOptions. Read data.web[] with url, title, description. Example: return post("/v2/search",{query:"a topic",limit:3}).data.web. POST /v2/scrape takes url (HTTPS string), optional formats (["markdown"]), onlyMainContent (boolean), maxAge (milliseconds) and waitFor. Read data.markdown and data.metadata.sourceURL. No actions, proxies, other formats or extra features.',
  },
  tavily: {
    key: "TAVILY_API_KEY",
    packageName: "tavily-mcp",
    version: "0.2.22",
    origin: "https://api.tavily.com",
    search: "/search",
    read: "/extract",
    ...pinned({
      entry: "tavily-mcp/build/index.js",
      names: ["tavily_search", "tavily_extract"],
      credential: "tavily",
      env: (_base, nonce) => ({ TAVILY_API_KEY: nonce }),
    }),
    notes:
      http +
      'Tavily POST /search takes query (string), max_results (1–10), search_depth ("basic" or "advanced"), topic, include_domains and exclude_domains (arrays of hostnames), time_range, start_date, end_date, country, exact_match, include_raw_content (boolean), chunks_per_source, include_usage. Read results[] with url, title, content and optional raw_content. Example: return post("/search",{query:"a topic",max_results:3}).results. POST /extract takes urls (array of HTTPS strings), optional format ("markdown" or "text"), query, extract_depth ("basic" or "advanced"). Read results[] with url and raw_content, also failed_results.',
  },
  perplexity: {
    key: "PERPLEXITY_API_KEY",
    packageName: "@perplexity-ai/mcp-server",
    version: "1.5.0",
    origin: "https://api.perplexity.ai",
    search: "/search",
    read: "/v1/context",
    ...pinned({
      entry: "@perplexity-ai/mcp-server/dist/index.js",
      names: ["perplexity_search", "perplexity_context"],
      credential: "bearer",
      env: (base, nonce) => ({
        PERPLEXITY_BASE_URL: base,
        PERPLEXITY_API_KEY: nonce,
        PERPLEXITY_TIMEOUT_MS: "30000",
      }),
    }),
    notes:
      http +
      'Perplexity POST /search takes query (single string), max_results (1–10), max_tokens_per_page, max_tokens, search_domain_filter (array of hostnames, minus prefix for exclusions), search_recency_filter, country, search_type ("web" or "fast"). Read results[] with url, title, snippet. Example: return post("/search",{query:"a topic",max_results:3}).results. POST /v1/context takes urls (array of HTTPS strings), optional formats (["markdown"] or ["highlights"] with highlights:{query:string}), max_age_seconds, cache_only. Read results[] with url, status, markdown or highlights. No criteria.',
  },
};
