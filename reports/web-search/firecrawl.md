# Firecrawl · paired search report

[Full comparison](README.md) · [Interactive evidence](index.html) · [Method](../../docs/terra.md)

GPT-6.1 Terra used the direct Firecrawl API and firecrawl-mcp@3.43.0 on 16 matched jobs. This is a small sample on one host.

The original rule passed **13/16 API** and **15/16 MCP** attempts. The expanded check passed **16/16 API** and **16/16 MCP** on the same submissions. The API supported 44/48 individual claims under the original rule and MCP supported 47/48. Across all 16 jobs, MCP cost $0.2598 more (17.1% more) than the API. Both paths include model and service charges.

Before retrieval, MCP added 2,261 input tokens per [opening request](openings.csv). We verified that everything except the tool definitions matched within each pair. Later costs include the agent’s retrieval choices.

On the first employment task the MCP session accumulated 250,502 input tokens. Its largest request used 121,699. Both paths passed the original checks. The earlier host’s 64,000-token cumulative cap would have hit this workload. On the Node.js task the API cited a version-specific title, which the original status check rejected.

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| All | 16 | 13 | 0 | 2 | 1 | 13/16 | 15/16 | 16/16 | 16/16 | $3.2928 |
| Round 1 | 8 | 7 | 0 | 1 | 0 | 7/8 | 8/8 | 8/8 | 8/8 | $1.6036 |
| Reversed order | 8 | 6 | 0 | 1 | 1 | 6/8 | 7/8 | 8/8 | 8/8 | $1.6892 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

## Cost per fully supported completion

| Sample | Path | Requests | Input tokens | Inference | Service | Total | Per pass | Per expanded pass |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Firecrawl | API | 46 | 1,328,673 | $1.2815 | $0.2350 | $1.5165 | $0.1167 | $0.0948 |
| Firecrawl | MCP | 48 | 1,768,434 | $1.5313 | $0.2450 | $1.7763 | $0.1184 | $0.1110 |

Per pass divides the entire path’s cost, including unsuccessful attempts, by its fully supported completions. Expanded uses the same spend with the alternate evidence check. Input counts include repeated context. These are reference costs, not account invoices.

## Did the server path preserve the required evidence?

Across 48 MCP calls with successful service responses, the original data contained 48 of 48 required facts by their deadlines. The direct rendering of those same responses exposed 48. The actual server path exposed 48. This diagnostic uses the expanded evidence check. It holds retrieved data fixed and says nothing about facts the agent never requested.

Across these calls the same service data occupied 2,073,353 bytes in the direct host and 2,073,842 bytes on the MCP path, including host-added references. The complete live sessions cost $1.5165 through the API and $1.7763 through MCP. Session costs also reflect differences in requests, cached input and reasoning.

## Individual pairs

| Task · round | First | Original | Alternate | Requests API / MCP | Total input API / MCP | Cost API / MCP |
|---|---|---|---|---:|---:|---:|
| SQLite 3.49 · 1 | API | Both | Both | 3 / 3 | 10588 / 19498 | $0.0267 / $0.0247 |
| Node.js 22 · 1 | MCP | MCP only | Both | 2 / 3 | 7082 / 73256 | $0.0279 / $0.0841 |
| Python 3.12 · 1 | API | Both | Both | 3 / 3 | 23893 / 29653 | $0.0275 / $0.0331 |
| BLS employment · 1 | MCP | Both | Both | 3 / 3 | 69322 / 250502 | $0.0978 / $0.2430 |
| SQLite 3.49 · 2 | MCP | Both | Both | 3 / 3 | 10601 / 19547 | $0.0267 / $0.0247 |
| Node.js 22 · 2 | API | Neither | Both | 3 / 3 | 30477 / 48092 | $0.0597 / $0.0619 |
| Python 3.12 · 2 | MCP | Both | Both | 3 / 3 | 16240 / 29680 | $0.0272 / $0.0262 |
| BLS employment · 2 | API | Both | Both | 3 / 3 | 236920 / 250438 | $0.2370 / $0.2359 |
| SQLite 3.43 · 1 | MCP | Both | Both | 3 / 4 | 10984 / 24845 | $0.0271 / $0.0337 |
| Node.js 24 · 1 | API | Both | Both | 3 / 3 | 38057 / 49802 | $0.0584 / $0.0635 |
| Python 3.9 · 1 | MCP | Both | Both | 3 / 2 | 13330 / 21161 | $0.0245 / $0.0282 |
| BLS prices · 1 | API | Both | Both | 3 / 3 | 412176 / 425646 | $0.3988 / $0.4048 |
| SQLite 3.43 · 2 | API | Both | Both | 3 / 3 | 10954 / 19909 | $0.0270 / $0.0251 |
| Node.js 24 · 2 | MCP | MCP only | Both | 2 / 3 | 6099 / 53446 | $0.0266 / $0.0559 |
| Python 3.9 · 2 | API | Both | Both | 3 / 3 | 19841 / 27338 | $0.0250 / $0.0339 |
| BLS prices · 2 | MCP | Both | Both | 3 / 3 | 412109 / 425621 | $0.3987 / $0.3976 |

Total input includes repeated context. It is a billing measure. The context limit applies to a single request. Dollar figures include 0 service requests charged at a reference estimate. The gateway blocked 0 requests.

## Review of every miss

### Node.js 22 · 1 · API

Alternate result **Pass**. Submitted decision "22.12.0", expected "22.12.0". The domain-restricted search policy was satisfied.

- **first_status** returned "Current", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://nodejs.org/en/blog/release/v22.9.0) contained “Node.js 22.9.0 (Current)”. The alternate rule accepts this citation.
- **status** returned "LTS", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://nodejs.org/en/blog/release/v22.12.0) contained “Node.js 22.12.0 (LTS)”. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-node-r1.json) under terra-node-r1-firecrawl-node22-api.

### Node.js 22 · 2 · API

Alternate result **Pass**. Submitted decision "22.12.0", expected "22.12.0". The domain-restricted search policy was satisfied.

- **first_status** returned "Current", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://nodejs.org/en/blog/release/v22.9.0) contained “Node.js 22.9.0 (Current)”. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-core-r2.json) under terra-core-r2-firecrawl-node22-api.

### Node.js 22 · 2 · MCP

Alternate result **Pass**. Submitted decision "22.12.0", expected "22.12.0". The domain-restricted search policy was satisfied.

- **first_status** returned "Current", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://nodejs.org/en/blog/release/v22.9.0) contained “Node.js 22.9.0 (Current)”. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-core-r2.json) under terra-core-r2-firecrawl-node22-mcp.

### Node.js 24 · 2 · API

Alternate result **Pass**. Submitted decision "24.11.0", expected "24.11.0". The domain-restricted search policy was satisfied.

- **first_status** returned "Current", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://nodejs.org/en/blog/release/v24.9.0) contained “Node.js 24.9.0 (Current)”. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra-full/terra-full-node24-r2.json) under terra-full-node24-r2-firecrawl-node24-api.

## Largest difference in input volume

The largest absolute difference in billed input occurred on **BLS employment · 1**. The two agents selected their own requests. The full message totals below include computation results and the host’s reference IDs.

| Path | Searches | Reads | Tool output bytes | Total input tokens | Peak input tokens | Cost |
|---|---:|---:|---:|---:|---:|---:|
| API | 2 | 1 | 162,843 | 69,322 | 62,654 | $0.0978 |
| MCP | 1 | 2 | 310,584 | 250,502 | 121,699 | $0.2430 |

Holding the MCP session’s retrievals fixed, the direct host would send 310,594 bytes of tool results and the MCP host sent 310,584. The remaining workflow differences include the selected operations, tool definitions and repeated context.

## What to inspect next

Repeat large-document tasks with the same upstream pages and compare full-page delivery with an explicitly requested section. Track whether lower input volume preserves the cited row, source URL and decision.
