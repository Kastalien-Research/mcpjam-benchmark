# Web search through MCP

**Does a research agent reach a better-supported decision through a search service’s MCP server than through that service’s API?** This repository gives GPT-6.1 Terra matched tasks on Exa, Firecrawl, Tavily and Perplexity. It records the actual service response, what reached the agent, the specific evidence it chose and the decision it made.

[Two-page brief](reports/terra/brief.pdf) · [Interactive report](reports/terra/index.html) · [Results and methods](reports/terra/README.md) · [Run data](reports/terra/runs.csv) · [Reproduction guide](docs/terra.md)

## What the pilot establishes

On 18 December 2026, both paths passed **27 of 32 jobs** with the original evidence checker. The API won one pair and MCP won one. Both passed 26 pairs and both missed four. Every attempt got the factual values and final decision right.

The original checker rejected ten answers with equivalent support, including correctly cited table cells. After reviewing the first round, we [fixed a second set of checks](docs/terra-review.md) before reversing the run order. On the 16 reversed pairs the original rule gave each path 14 passes, and the expanded rule gave each path 16. Across both rounds the expanded result was **32/32 on each path**. The four tasks reached a ceiling. The sample cannot establish general equivalence or rank the servers.

| Per-service review | Original API | Original MCP | Expanded API | Expanded MCP |
|---|---:|---:|---:|---:|
| [Exa](reports/terra/exa.md) | 6/8 | 6/8 | 8/8 | 8/8 |
| [Firecrawl](reports/terra/firecrawl.md) | 6/8 | 7/8 | 8/8 | 8/8 |
| [Tavily](reports/terra/tavily.md) | 8/8 | 7/8 | 8/8 | 8/8 |
| [Perplexity](reports/terra/perplexity.md) | 7/8 | 7/8 | 8/8 | 8/8 |

**Did evidence get lost?** We also took the exact responses obtained during 93 successful MCP calls and rendered them through the direct host. Both renderings preserved all 96 required facts by the relevant deadlines under the expanded rule. That comparison holds retrieval fixed. The live agent could still make different requests on the two paths.

**What did it cost?** At reference rates, the first eight live pairs cost $0.60. All 32 live pairs cost $3.09, split between $1.66 through the APIs and $1.43 through MCP. The separate frozen control cost about $0.015. These are pilot estimates and include requests valued at reference prices. The [service reports](reports/terra/README.md#each-service-against-its-own-api) show how the agent’s choices affected input volume.

## Verify offline

Use Node.js 24.12 or later. After installation, the checks need no credentials or paid services. Download the HTML file to use its interactive controls locally.

```sh
npm ci --ignore-scripts
npm run terra:check
```

- `npm run terra:replay` verifies the [compact evidence](evidence/terra/index.json), recomputes the two scores and checks the generated reports.
- `npm run terra:demo` uses real pinned MCP packages, a local fixture and scripted model responses. It requires a loopback socket.
- `npm run terra -- plan` previews the default Firecrawl pair and spending controls.
- `npm run verify` runs every test and replays the historical studies too.

## Run a live pair

Supply `OPENAI_API_KEY` and `FIRECRAWL_API_KEY` in the process environment, or use the [Secret Manager option](docs/terra.md#repeat-a-small-live-comparison). The first command incurs charges. The second replays the local record for free.

```sh
npm run terra -- run --live --label my-fire --providers firecrawl --tasks sqlite49
npm run terra -- replay --label my-fire
```

Each answer uses a strict JSON schema with passage references. Full native replies stay in the workspace. The host gives the model the complete source fields with attached references, preserves reasoning items across turns and meters actual usage. The [runner](src/terra/session.ts) produces local [MCPJam SDK evaluations](src/terra/inspector.ts). Raw records and exports stay in the ignored `runs/` directory. The [experiment plan](docs/terra-plan.md) and [technical guide](docs/terra.md) explain the read-only gateway, model limits and cost safeguards.

## Earlier studies

[Archived calibration work](CALIBRATION.md) preserves the previous host, input limits, quotation graders, published records and commands. The earlier Firecrawl split is a development observation under those conditions. The Terra comparison starts from new sessions and excludes those scores.
