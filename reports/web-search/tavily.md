# Tavily · paired search report

[Full comparison](README.md) · [Interactive evidence](index.html) · [Method](../../docs/terra.md)

GPT-6.1 Terra used the direct Tavily API and tavily-mcp@0.2.22 on 16 matched jobs. This is a small sample on one host.

The original rule passed **12/16 API** and **15/16 MCP** attempts. The expanded check passed **13/16 API** and **16/16 MCP** on the same submissions. The API supported 43/48 individual claims under the original rule and MCP supported 46/48. Across all 16 jobs, MCP cost $0.2029 less (25.6% less) than the API. Both paths include model and service charges.

Before retrieval, MCP added 470 input tokens per [opening request](openings.csv). We verified that everything except the tool definitions matched within each pair. Later costs include the agent’s retrieval choices.

On the first SQLite task the MCP agent selected patch-specific headings for two dates. Those citations contained the exact version and date, even though the original rule recognized only the page title. Both paths passed the original check when their order reversed.

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| All | 16 | 11 | 1 | 4 | 0 | 12/16 | 15/16 | 13/16 | 16/16 | $1.3839 |
| Round 1 | 8 | 5 | 1 | 2 | 0 | 6/8 | 7/8 | 7/8 | 8/8 | $0.7102 |
| Reversed order | 8 | 6 | 0 | 2 | 0 | 6/8 | 8/8 | 6/8 | 8/8 | $0.6737 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

## Cost per fully supported completion

| Sample | Path | Requests | Input tokens | Inference | Service | Total | Per pass | Per expanded pass |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Tavily | API | 50 | 368,877 | $0.3694 | $0.4240 | $0.7934 | $0.0661 | $0.0610 |
| Tavily | MCP | 51 | 241,508 | $0.1665 | $0.4240 | $0.5905 | $0.0394 | $0.0369 |

Per pass divides the entire path’s cost, including unsuccessful attempts, by its fully supported completions. Expanded uses the same spend with the alternate evidence check. Input counts include repeated context. These are reference costs, not account invoices.

## Did the server path preserve the required evidence?

Across 51 MCP calls with successful service responses, the original data contained 48 of 48 required facts by their deadlines. The direct rendering of those same responses exposed 48. The actual server path exposed 48. This diagnostic uses the expanded evidence check. It holds retrieved data fixed and says nothing about facts the agent never requested.

Across these calls the same service data occupied 209,477 bytes in the direct host and 202,004 bytes on the MCP path, including host-added references. The complete live sessions cost $0.7934 through the API and $0.5905 through MCP. Session costs also reflect differences in requests, cached input and reasoning.

## Individual pairs

| Task · round | First | Original | Alternate | Requests API / MCP | Total input API / MCP | Cost API / MCP |
|---|---|---|---|---:|---:|---:|
| SQLite 3.49 · 1 | MCP | API only | Both | 3 / 4 | 12116 / 14139 | $0.0358 / $0.0442 |
| Node.js 22 · 1 | API | Both | Both | 3 / 2 | 45701 / 23004 | $0.0687 / $0.0375 |
| Python 3.12 · 1 | MCP | Both | Both | 6 / 4 | 47462 / 17110 | $0.0992 / $0.0410 |
| BLS employment · 1 | API | Both | Both | 3 / 3 | 49082 / 11624 | $0.0844 / $0.0329 |
| SQLite 3.49 · 2 | API | Both | Both | 3 / 3 | 12136 / 7355 | $0.0358 / $0.0285 |
| Node.js 22 · 2 | MCP | Both | Both | 2 / 2 | 14588 / 22825 | $0.0306 / $0.0345 |
| Python 3.12 · 2 | API | Both | Both | 4 / 7 | 12965 / 36769 | $0.0440 / $0.0875 |
| BLS employment · 2 | MCP | Both | Both | 3 / 3 | 9535 / 8991 | $0.0323 / $0.0300 |
| SQLite 3.43 · 1 | API | MCP only | Both | 5 / 3 | 14125 / 7074 | $0.0546 / $0.0307 |
| Node.js 24 · 1 | MCP | Both | Both | 2 / 2 | 13128 / 14602 | $0.0293 / $0.0295 |
| Python 3.9 · 1 | API | MCP only | MCP only | 2 / 4 | 7149 / 17483 | $0.0222 / $0.0443 |
| BLS prices · 1 | MCP | Both | Both | 2 / 3 | 6340 / 11996 | $0.0229 / $0.0331 |
| SQLite 3.43 · 2 | MCP | Both | Both | 4 / 3 | 14086 / 9827 | $0.0464 / $0.0317 |
| Node.js 24 · 2 | API | MCP only | MCP only | 2 / 2 | 12987 / 14632 | $0.0291 / $0.0268 |
| Python 3.9 · 2 | MCP | Both | Both | 3 / 4 | 17261 / 16086 | $0.0352 / $0.0378 |
| BLS prices · 2 | API | MCP only | MCP only | 3 / 2 | 80216 / 7991 | $0.1229 / $0.0205 |

Total input includes repeated context. It is a billing measure. The context limit applies to a single request. Dollar figures include 101 service requests charged at a reference estimate. The gateway blocked 0 requests.

## Review of every miss

### SQLite 3.49 · 1 · MCP

Alternate result **Pass**. Submitted decision "3.49.0", expected "3.49.0".

- **date_b** returned "2025-02-18", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://www.sqlite.org/releaselog/3_49_1.html) contained “Changes in this specific patch release, version 3.49.1 (2025-02-18)”. The alternate rule accepts this citation.
- **date_c** returned "2025-05-07", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://www.sqlite.org/releaselog/3_49_2.html) contained “Changes in this specific patch release, version 3.49.2 (2025-05-07)”. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-sql-r1.json) under terra-sql-r1-tavily-sqlite49-mcp.

### SQLite 3.43 · 1 · API

Alternate result **Pass**. Submitted decision "3.43.0,3.43.1", expected "3.43.0,3.43.1".

- **date_b** returned "2023-09-11", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://www.sqlite.org/releaselog/3_43_1.html) contained “Changes in this specific patch release, version 3.43.1 (2023-09-11)”. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra-full/terra-full-sqlite43-r1.json) under terra-full-sqlite43-r1-tavily-sqlite43-api.

### Python 3.9 · 1 · API

Alternate result **Miss**. Submitted decision "112", expected "112".

- **last_date** returned "2022-05-17", the correct value. The original checker reported “wrong source”. The cited record used HTTP. Both checks require HTTPS. See the [required page](https://www.python.org/downloads/release/python-3913/). The record contained “Release date: May 17, 2022”. It also missed under the alternate rule.

[Check the recorded batch](../../evidence/terra-full/terra-full-python39-r1.json) under terra-full-python39-r1-tavily-python39-api.

### Node.js 24 · 2 · API

Alternate result **Miss**. Submitted decision "24.11.0", expected "24.11.0". The domain-restricted search policy was satisfied.

- **status** returned "LTS", the correct value. The original checker reported “wrong source”. The Node.js URL omitted the required /en/ path segment. See the [required page](https://nodejs.org/en/blog/release/v24.11.0). The record contained “2025-10-28, Version 24.11.0 'Krypton' (LTS)”. It also missed under the alternate rule.
- **codename** returned "Krypton", the correct value. The original checker reported “wrong source”. The Node.js URL omitted the required /en/ path segment. See the [required page](https://nodejs.org/en/blog/release/v24.11.0). The record contained “2025-10-28, Version 24.11.0 'Krypton' (LTS)”. It also missed under the alternate rule.

[Check the recorded batch](../../evidence/terra-full/terra-full-node24-r2.json) under terra-full-node24-r2-tavily-node24-api.

### BLS prices · 2 · API

Alternate result **Miss**. Submitted decision "-0.3", expected "-0.3".

- **september** returned "3.0", the correct value. The original checker reported “wrong source”. The cited archive URL included a query string that neither check accepts. See the [required page](https://www.bls.gov/news.release/archives/cpi_10242025.htm). The record contained “all items index increased 3.0 percent before seasonal adjustment”. It also missed under the alternate rule.

[Check the recorded batch](../../evidence/terra-full/terra-full-prices-r2.json) under terra-full-prices-r2-tavily-prices-api.

## Largest difference in input volume

The largest absolute difference in billed input occurred on **BLS prices · 2**. The two agents selected their own requests. The full message totals below include computation results and the host’s reference IDs.

| Path | Searches | Reads | Tool output bytes | Total input tokens | Peak input tokens | Cost |
|---|---:|---:|---:|---:|---:|---:|
| API | 2 | 1 | 204,925 | 80,216 | 75,482 | $0.1229 |
| MCP | 2 | 0 | 4,423 | 7,991 | 2,833 | $0.0205 |

Holding the MCP session’s retrievals fixed, the direct host would send 4,725 bytes of tool results and the MCP host sent 4,423. The remaining workflow differences include the selected operations, tool definitions and repeated context.

## What to inspect next

Compare passage selection when a title and multiple patch notes mention adjacent versions. Include prior changes as deliberate distractors. Record whether the model selects the right version, section and source.
