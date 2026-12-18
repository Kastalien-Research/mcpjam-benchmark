# Firecrawl · paired search report

[Full comparison](README.md) · [Interactive evidence](index.html) · [Method](../../docs/terra.md)

GPT-6.1 Terra used the direct Firecrawl API and firecrawl-mcp@3.43.0 on 8 matched jobs. This is a small sample on one host.

On the first employment task the MCP session accumulated 250,502 input tokens. Its largest request used 121,699. Both paths passed the original checks. The earlier host’s 64,000-token cumulative cap would have hit this workload. On the Node.js task the API cited a version-specific title, which the original status check rejected.

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| All | 8 | 6 | 0 | 1 | 1 | 6/8 | 7/8 | 8/8 | 8/8 | $1.2641 |
| Core | 2 | 1 | 0 | 1 | 0 | 1/2 | 2/2 | 2/2 | 2/2 | $0.1633 |
| Extension | 2 | 2 | 0 | 0 | 0 | 2/2 | 2/2 | 2/2 | 2/2 | $0.4014 |
| Reversed order | 4 | 3 | 0 | 0 | 1 | 3/4 | 3/4 | 4/4 | 4/4 | $0.6994 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

## Did the server path preserve the required evidence?

Across 24 MCP calls with successful service responses, the original data contained 24 of 24 required facts by their deadlines. The direct rendering of those same responses exposed 24. The actual server path exposed 24. This diagnostic uses the expanded evidence check. It holds retrieved data fixed and says nothing about facts the agent never requested.

Across these calls the same service data occupied 832,008 bytes in the direct host and 832,378 bytes on the MCP path, including host-added references. The complete live sessions cost $0.5305 through the API and $0.7336 through MCP. Session costs also reflect differences in requests, cached input and reasoning.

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

## Largest difference in input volume

The largest absolute difference in billed input occurred on **BLS employment · 1**. The two agents selected their own requests. The full message totals below include computation results and the host’s reference IDs.

| Path | Searches | Reads | Tool output bytes | Total input tokens | Peak input tokens | Cost |
|---|---:|---:|---:|---:|---:|---:|
| API | 2 | 1 | 162,843 | 69,322 | 62,654 | $0.0978 |
| MCP | 1 | 2 | 310,584 | 250,502 | 121,699 | $0.2430 |

Holding the MCP session’s retrievals fixed, the direct host would send 310,594 bytes of tool results and the MCP host sent 310,584. The remaining workflow differences include the selected operations, tool definitions and repeated context.

## What to inspect next

Repeat large-document tasks with the same upstream pages and compare full-page delivery with an explicitly requested section. Track whether lower input volume preserves the cited row, source URL and decision.
