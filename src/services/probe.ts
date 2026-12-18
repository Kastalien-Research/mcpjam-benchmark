import { mkdirSync } from "node:fs";
import { parseArgs } from "node:util";
import { Budget, money, spend } from "../budget.ts";
import { bytes, digest, ensure, save, type Call } from "../core.ts";
import { secret } from "../credentials.ts";
import { visible } from "../agent.ts";
import { isLabel } from "../local.ts";
import { findWitness } from "../passages/grade.ts";
import { maxDisplay, render } from "../passages/index.ts";
import { urls } from "../passages/sources.ts";
import { jobCase } from "../passages/tasks.ts";
import { SearchMeter, maxRequest, upstream } from "./meter.ts";
import { config, providers, type Provider } from "./providers.ts";
import { serviceHits } from "./study.ts";

const query = "Python 3.10.18 release date",
  urlsToRead = [urls.py10];
const cases: Record<Provider, Call[]> = {
  exa: [
    { name: "web_search_advanced_exa", args: { query, includeDomains: ["python.org"], numResults: 3 } },
    { name: "web_fetch_exa", args: { urls: urlsToRead, maxCharacters: 5000 } },
  ],
  tavily: [
    { name: "tavily_search", args: { query, include_domains: ["python.org"], max_results: 3 } },
    { name: "tavily_extract", args: { urls: urlsToRead } },
  ],
  perplexity: [
    { name: "perplexity_search", args: { query, search_domain_filter: ["python.org"], max_results: 3 } },
    { name: "perplexity_context", args: { urls: urlsToRead, formats: ["markdown"] } },
  ],
  firecrawl: [
    { name: "firecrawl_search", args: { query, includeDomains: ["python.org"], limit: 3 } },
    { name: "firecrawl_scrape", args: { url: urls.py10, formats: ["markdown"] } },
  ],
};
const { values } = parseArgs({
  options: {
    label: { type: "string" },
    "gcp-project": { type: "string" },
    "secret-version": { type: "string", default: "1" },
    provider: { type: "string" },
    live: { type: "boolean" },
  },
});
const selection = providers.filter((p) => !values.provider || p === values.provider);
ensure(selection.length > 0, "Unknown service");
const label = values.label ?? "services-probe-" + Date.now();
ensure(isLabel(label), "Invalid label");
const ceiling = selection.reduce((s, p) => s + maxRequest[p] * 8, 0);
console.log("Probe for", selection.join(", "), "including retries up to", money(ceiling));
async function main() {
  if (!values.live) return;
  const budget = new Budget("runs", label, ceiling);
  try {
    mkdirSync("runs/" + label, { mode: 0o700 });
    for (const p of selection) {
      const c = config[p],
        key = await secret(c.key, values["gcp-project"], values["secret-version"]);
      const meter = new SearchMeter(p, upstream(p, key), budget);
      const server = await c.start(meter);
      try {
        const records = [];
        for (const [k, call] of cases[p].entries()) {
          const before = meter.exchanges.length;
          const r = await server.invoke(call);
          const hits = serviceHits(p)(
            { exchanges: [before, meter.exchanges.length], wire: [k, k + 1] },
            meter.exchanges,
            meter.wire,
          );
          const text = visible(r.output, maxDisplay);
          const match = findWitness(
            [{ ...render(text, [], 0, "", new Set(), false), hits, error: r.error }],
            urls.py10,
            jobCase("twins").opening.facts.ten_date.anchor,
          );
          const row = {
            tool: call.name,
            bytes: bytes(r.output),
            error: r.error,
            status: meter.exchanges.slice(before).map((x) => x.status),
            hits: hits.length,
            anchor: !!match,
            preserved: !!match?.via,
            shown: match?.display !== undefined,
          };
          records.push(row);
          console.log(p, JSON.stringify(row));
          if (meter.fatal) break;
        }
        const probe = { p, version: c.version, records, exchanges: meter.exchanges, wire: meter.wire };
        ensure(!JSON.stringify(probe).includes(key), "Sensitive trace");
        save("runs/" + label + "/" + p + ".json", { probe, hash: digest(probe) });
        ensure(
          !meter.fatal && records.every((r) => !r.error && r.status.includes(200)),
          meter.fatal || "Unsuccessful probe",
        );
      } finally {
        await server.close();
      }
    }
  } finally {
    budget.close();
    console.log(label, "probe total", money(budget.total), "cumulative", money(spend("runs").total));
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
