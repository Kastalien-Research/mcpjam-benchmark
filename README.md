# Web search through MCP

**How often can the same agent deliver a correct, verifiable research decision through a search server compared with its direct API?** GPT-6.1 Terra ran eight two-stage research tasks on Exa, Firecrawl, Tavily and Perplexity. Each task ran twice per service, with the API and MCP taking turns going first. All 128 live attempts are included.

[Four-page brief](reports/web-search/brief.pdf) · [Interactive report](reports/web-search/index.html) · [What remains](reports/web-search/README.md#what-remains) · [Adjust task weights](reports/web-search/services-mix.html) · [Results and evidence](reports/web-search/README.md) · [Reproduction](docs/terra-full.md)

**[Full report with all four servers](reports/web-search/full-report.pdf)** · [Exa](reports/web-search/exa.pdf) · [Firecrawl](reports/web-search/firecrawl.pdf) · [Tavily](reports/web-search/tavily.pdf) · [Perplexity](reports/web-search/perplexity.pdf)

## What changed?

The original evidence rule passed **54/64 API** and **59/64 MCP** attempts, a difference of **+7.8 percentage points** for MCP. Both passed in 53 pairs, the API alone passed in 1, MCP alone passed in 6, and neither passed in 4.

The [expanded rule](docs/terra-review.md) accepted equivalent headings and table entries in the same selected citations. This gave **61/64 API** and **64/64 MCP**. Before checking citations and search policy, **128/128** attempts had correct values and decisions.

**All three remaining misses came from source URL checks on the [Tavily API path](reports/web-search/tavily.md#review-of-every-miss).** One Python citation used HTTP, a Node.js URL omitted the English-language path and a BLS archive URL carried a query string. The selected passages contained the requested facts. The recorded completion gap therefore depends on the citation policy. It gives no evidence that any of these servers removed a required fact.

## Each server against its own API

| Service | API | MCP | API expanded | MCP expanded | API cost | MCP cost | Extra MCP input tokens at opening |
|---|---:|---:|---:|---:|---:|---:|---:|
| [Exa](reports/web-search/exa.md) | 14/16 | 14/16 | 16/16 | 16/16 | $0.7144 | $0.4281 | 846 |
| [Firecrawl](reports/web-search/firecrawl.md) | 13/16 | 15/16 | 16/16 | 16/16 | $1.5165 | $1.7763 | 2,261 |
| [Tavily](reports/web-search/tavily.md) | 12/16 | 15/16 | 13/16 | 16/16 | $0.7934 | $0.5905 | 470 |
| [Perplexity](reports/web-search/perplexity.md) | 15/16 | 15/16 | 16/16 | 16/16 | $0.4865 | $0.3020 | 1,053 |
| **All** | 54/64 | 59/64 | 61/64 | 64/64 | $3.5108 | $3.0968 | — |

The last column measures an interface difference before retrieval. Only the tool definitions differed within each [opening pair](reports/web-search/openings.csv). The cost columns include the complete sessions, which can take different routes. The live workload totaled **$6.6076** at reference rates, with 168 service charges estimated. The gateway blocked 0 requests.

## Did a required fact disappear?

For the 179 successful MCP calls we rendered the exact same service responses for the direct client. By the time each claim was due, the source records contained 192/192 required facts. The direct rendering exposed **192/192** and the server path exposed **192/192** under the expanded check. A fact can reach the agent even if the agent cites a different passage or the checker rejects its source address.

The study covers two tasks each for SQLite, Node.js, Python and U.S. labor statistics. Repeated questions share sources. These observations describe the tested packages, host and model. They cannot establish provider rankings or isolate a protocol-wide effect.

## Verify without credentials

Use Node.js 24.12 or newer. Download the HTML files to use their controls offline. After installation, verification requires no paid calls. Package tests use local loopback sockets.

```sh
npm ci --ignore-scripts
npm run research:check
npm run verify
```

The [research check](src/terra/full.ts) rejects missing assignments, duplicate traces and incorrect repeat order. It replays the [live batches](reports/web-search/batches.csv), checks opening requests and compares the generated tables with the published [attempts](reports/web-search/runs.csv). Each local live run also creates private MCPJam SDK evaluations.

## Scope and earlier work

The [first four Terra tasks](reports/terra/README.md) supply 32 of these 64 pairs. The [completion plan](docs/terra-full-plan.md) added the remaining four tasks under the same grading rules. The [inventory and recovery experiments](reports/comparison/README.md) investigate other interface effects, including the consequences of dropping result scores. Those diagnostics, the frozen control and [earlier model studies](CALIBRATION.md) are excluded from every total here.
