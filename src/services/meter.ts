import { Budget, requestsPerTrial, USD } from "../budget.ts";
import { bytes, elapsed, ensure, now, record, type Args } from "../core.ts";
import { price, type Backend, type Exchange, type Wire } from "../live/gateway.ts";
import { page } from "../passages/sources.ts";
import { config, type Provider } from "./providers.ts";

// Same request policy on both paths. Monetary units are billionths of a dollar.
// FC uses a reference $5 per 1,000 credits, Tavily $8 per 1,000. Keep native units.
export const maxRequest = {
  exa: 7_000_000,
  firecrawl: 10_000_000,
  tavily: 16_000_000,
  perplexity: 5_000_000,
};
export const credit = { firecrawl: 5_000_000, tavily: 8_000_000 };
const only = (o: Args, keys: string) => Object.keys(o).every((k) => keys.split(" ").includes(k));
const size = (v: unknown) =>
  v === undefined || (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 10);
function eligible(u: unknown) {
  return (
    /^(python.org|nodejs.org|sqlite.org|bls.gov)\//.test(page(u)) &&
    typeof u === "string" &&
    !/[?#%\\]/.test(u) &&
    !u.includes("..") &&
    !/\.(pdf|xml|zip|gz|tgz|dmg|exe|msi|docx?|pptx?|xlsx?)$/i.test(u)
  );
}
const validUrls = (v: unknown) => Array.isArray(v) && v.length > 0 && v.length <= 3 && v.every(eligible);
const formats = (v: unknown, valid: string[]) =>
  v === undefined || (Array.isArray(v) && v.every((x) => valid.includes(x)));
export function authorize(p: Provider, path: string, b: Args): number {
  const c = config[p];
  if (bytes(JSON.stringify(b)) > 16384 || (path !== c.search && path !== c.read)) return 0;
  if (path === c.search) {
    if (typeof b.query !== "string" || !b.query.trim() || !size(b.limit) || !size(b.max_results))
      return 0;
    switch (p) {
      case "exa":
        return price(path, b, (u) => eligible(u.href));
      case "firecrawl":
        if (
          !only(
            b,
            "query highlights limit sources categories tbs filter location country includeDomains excludeDomains domainTools toolDetail origin",
          ) ||
          (b.highlights !== undefined &&
            typeof b.highlights !== "boolean" &&
            !(
              record(b.highlights) &&
              only(b.highlights, "maxCharacters") &&
              Number.isSafeInteger(b.highlights.maxCharacters)
            )) ||
          !formats(b.categories, ["developer", "gov", "research", "pdf"]) ||
          !formats(b.sources, ["web", "alexandria"])
        )
          return 0;
        return 2 * credit.firecrawl;
      case "tavily":
        if (
          !only(
            b,
            "query max_results search_depth topic include_domains exclude_domains time_range start_date end_date country include_raw_content include_images include_image_descriptions include_favicon exact_match chunks_per_source include_usage",
          ) ||
          ![undefined, "basic", "advanced"].includes(b.search_depth as string)
        )
          return 0;
        return (b.search_depth === "advanced" ? 2 : 1) * credit.tavily;
      case "perplexity":
        if (
          !only(
            b,
            "query max_results max_tokens_per_page max_tokens country search_domain_filter search_recency_filter search_type search_after_date_filter search_before_date_filter last_updated_after_filter last_updated_before_filter search_language_filter",
          ) ||
          ![undefined, "web", "fast"].includes(b.search_type as string)
        )
          return 0;
        return b.search_type === "fast" ? 1_000_000 : 5_000_000;
    }
  }
  if (p === "firecrawl") {
    if (
      !eligible(b.url) ||
      !only(
        b,
        "url formats onlyMainContent origin maxAge waitFor domainTools toolDetail mobile storeInCache includeTags excludeTags removeBase64Images proxy timeout location",
      ) ||
      !formats(b.formats, ["markdown"]) ||
      ![undefined, "auto", "basic"].includes(b.proxy as string)
    )
      return 0;
    return credit.firecrawl;
  }
  if (!validUrls(b.urls)) return 0;
  if (p === "exa") return price(path, b, (u) => eligible(u.href));
  if (p === "tavily") {
    if (
      !only(
        b,
        "urls extract_depth format query include_images include_favicon include_usage timeout chunks_per_source",
      ) ||
      ![undefined, "basic", "advanced"].includes(b.extract_depth as string)
    )
      return 0;
    return (b.extract_depth === "advanced" ? 2 : 1) * credit.tavily;
  }
  if (
    !only(
      b,
      "urls formats highlights max_age_seconds cache_only snapshot_as_of timeout_ms if_modified_since",
    ) ||
    !formats(b.formats, ["markdown", "highlights", "links"]) ||
    (b.highlights !== undefined &&
      (!record(b.highlights) || !only(b.highlights, "query max_tokens_per_url")))
  )
    return 0;
  return (b.urls as string[]).length * 1_000_000;
}

// The archived runs retain their exact price limits. The native profile uses
// service-specific billing units, shared by the MCP and direct transports.
export function nativePrice(p: Provider, path: string, b: Args): number {
  if (bytes(JSON.stringify(b)) > 131_072) return 0;
  const c = config[p];
  if (path === c.search) {
    if (p === "exa") {
      const { numResults = 10, ...rest } = b;
      if (
        typeof numResults !== "number" ||
        !Number.isSafeInteger(numResults) ||
        numResults < 1 ||
        numResults > 100
      )
        return 0;
      const base = authorize(p, path, rest);
      return base && base + Math.max(numResults - 10, 0) * 1_000_000;
    }
    if (p === "firecrawl") {
      const { limit = 10, scrapeOptions, ...rest } = b;
      if (typeof limit !== "number" || !Number.isSafeInteger(limit) || limit < 1 || limit > 100)
        return 0;
      const base = authorize(p, path, rest);
      if (!base) return 0;
      if (
        scrapeOptions !== undefined &&
        (!record(scrapeOptions) ||
          !only(scrapeOptions, "formats onlyMainContent maxAge waitFor removeBase64Images") ||
          !formats(scrapeOptions.formats, ["markdown"]))
      )
        return 0;
      return base * Math.ceil(limit / 10) + (scrapeOptions === undefined ? 0 : limit * credit.firecrawl);
    }
    const { max_results = 10, ...rest } = b;
    if (
      typeof max_results !== "number" ||
      !Number.isSafeInteger(max_results) ||
      max_results < 1 ||
      max_results > 20
    )
      return 0;
    if (p === "tavily" && (rest.search_depth === "fast" || rest.search_depth === "ultra-fast")) {
      // Reserve the more expensive tier. Reported usage wins at settlement.
      return authorize(p, path, { ...rest, search_depth: "advanced" });
    }
    return authorize(p, path, rest);
  }
  if (path === c.read && p !== "firecrawl") {
    if (!Array.isArray(b.urls) || !b.urls.length || !b.urls.every(eligible)) return 0;
    const unit = authorize(p, path, { ...b, urls: b.urls.slice(0, 1) });
    return unit * (p === "tavily" ? Math.ceil(b.urls.length / 5) : b.urls.length);
  }
  return authorize(p, path, b);
}

export function upstream(p: Provider, key: string, native = false): Backend {
  ensure(!!key, "Missing service credential");
  return async (path, body) => {
    ensure((native ? nativePrice : authorize)(p, path, body) > 0, "Unsupported search request");
    const auth: Record<string, string> =
      p === "exa" ? { "x-api-key": key } : { Authorization: "Bearer " + key };
    const res = await fetch(config[p].origin + path, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", ...auth },
      redirect: "error",
      signal: AbortSignal.timeout(native ? 120_000 : 25_000),
    });
    const raw = await res.text();
    ensure(!raw.includes(key), "Secret reflected in search response");
    return {
      status: res.status,
      response: res.ok ? JSON.parse(raw) : { error: p + " HTTP " + res.status },
    };
  };
}

export function entries(p: Provider, path: string, response: unknown): unknown[] {
  if (!record(response)) return [];
  if (p === "firecrawl") {
    const d = response.data;
    if (!record(d)) return [];
    return path === config[p].read ? [d] : Array.isArray(d.web) ? d.web : [];
  }
  return Array.isArray(response.results) ? response.results : [];
}

function charge(p: Provider, e: Exchange) {
  const r = e.response;
  ensure(record(r), "Unrecognized response");
  const usage = record(r.usage) ? r.usage : {};
  if (p === "firecrawl") {
    ensure(r.success !== false && record(r.data), "Malformed Firecrawl response");
    const meta = record(r.data.metadata) ? r.data.metadata : {};
    const reported = r.creditsUsed ?? meta.creditsUsed;
    if (typeof reported === "number") return reported * credit.firecrawl;
    return;
  }
  ensure(Array.isArray(r.results), "Missing search hits array");
  if (p === "exa" && record(r.costDollars) && typeof r.costDollars.total === "number")
    return Math.round(r.costDollars.total * USD);
  if (p === "tavily" && typeof usage.credits === "number") return usage.credits * credit.tavily;
  if (
    p === "perplexity" &&
    record(usage.cost) &&
    typeof usage.cost.total_cost === "number" &&
    (!usage.cost.currency || usage.cost.currency === "USD")
  )
    return Math.round(usage.cost.total_cost * USD);
}

// No direct network from either agent. Each actual operation (including retries
// from the pinned servers) crosses the same admission, cost and evidence checks.
export class SearchMeter {
  readonly wire: Wire[] = [];
  readonly exchanges: Exchange[] = [];
  fatal = "";
  provider: Provider;
  backend: Backend;
  budget: Pick<Budget, "reserve">;
  readonly native: boolean;
  constructor(p: Provider, backend: Backend, budget: Pick<Budget, "reserve">, native = false) {
    this.native = native;
    this.provider = p;
    this.backend = backend;
    this.budget = budget;
  }
  async post(path: string, body: Args) {
    const p = this.provider;
    const start = now();
    const cap = (this.native ? nativePrice : authorize)(p, path, body);
    const e: Exchange = {
      path,
      body,
      status: 400,
      response: { error: "Request outside search and page-read limits" },
      basis: "blocked",
      cost: 0,
      ms: 0,
    };
    this.exchanges.push(e);
    const exceeded = !this.native && this.exchanges.length > requestsPerTrial;
    if (this.fatal || !cap || exceeded) {
      if (exceeded) e.response = { error: "Request limit reached" };
      return { status: e.status, response: e.response };
    }
    try {
      ensure(this.native || cap <= maxRequest[p], "Unexpected reservation");
      const settle = this.budget.reserve(p + path, cap);
      e.basis = "reserved";
      e.cost = cap;
      const result = await this.backend(path, body);
      e.status = result.status;
      e.response = result.response;
      if (e.status === 200) {
        const actual = charge(p, e);
        e.basis = actual === undefined ? "estimate" : "reported";
        e.cost = actual ?? cap;
        settle(e.cost);
      } else if (![400, 404, 422].includes(e.status)) {
        this.fatal = p + " HTTP " + e.status;
      }
      return result;
    } catch {
      this.fatal = p + " transport, schema, or price failure";
      e.status = 502;
      e.response = { error: this.fatal };
      return { status: e.status, response: e.response };
    } finally {
      e.ms = elapsed(start);
    }
  }
}
