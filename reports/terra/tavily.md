# Tavily · paired search report

[Full comparison](README.md) · [Interactive evidence](index.html) · [Method](../../docs/terra.md)

GPT-6.1 Terra used the direct Tavily API and tavily-mcp@0.2.22 on 8 matched jobs. This is a small sample on one host.

On the first SQLite task the MCP agent selected patch-specific headings for two dates. Those citations contained the exact version and date, even though the original rule recognized only the page title. Both paths passed the original check when their order reversed.

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| All | 8 | 7 | 1 | 0 | 0 | 8/8 | 7/8 | 8/8 | 8/8 | $0.7670 |
| Core | 2 | 1 | 1 | 0 | 0 | 2/2 | 1/2 | 2/2 | 2/2 | $0.1862 |
| Extension | 2 | 2 | 0 | 0 | 0 | 2/2 | 2/2 | 2/2 | 2/2 | $0.2575 |
| Reversed order | 4 | 4 | 0 | 0 | 0 | 4/4 | 4/4 | 4/4 | 4/4 | $0.3233 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

## Did the server path preserve the required evidence?

Across 28 MCP calls with successful service responses, the original data contained 24 of 24 required facts by their deadlines. The direct rendering of those same responses exposed 24. The actual server path exposed 24. This diagnostic uses the expanded evidence check. It holds retrieved data fixed and says nothing about facts the agent never requested.

Across these calls the same service data occupied 125,717 bytes in the direct host and 121,536 bytes on the MCP path, including host-added references. The complete live sessions cost $0.4309 through the API and $0.3362 through MCP. Session costs also reflect differences in requests, cached input and reasoning.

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

Total input includes repeated context. It is a billing measure. The context limit applies to a single request. Dollar figures include 55 service requests charged at a reference estimate. The gateway blocked 0 requests.

## Review of every miss

### SQLite 3.49 · 1 · MCP

Alternate result **Pass**. Submitted decision "3.49.0", expected "3.49.0".

- **date_b** returned "2025-02-18", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://www.sqlite.org/releaselog/3_49_1.html) contained “Changes in this specific patch release, version 3.49.1 (2025-02-18)”. The alternate rule accepts this citation.
- **date_c** returned "2025-05-07", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://www.sqlite.org/releaselog/3_49_2.html) contained “Changes in this specific patch release, version 3.49.2 (2025-05-07)”. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-sql-r1.json) under terra-sql-r1-tavily-sqlite49-mcp.

## Largest difference in input volume

The largest absolute difference in billed input occurred on **BLS employment · 1**. The two agents selected their own requests. The full message totals below include computation results and the host’s reference IDs.

| Path | Searches | Reads | Tool output bytes | Total input tokens | Peak input tokens | Cost |
|---|---:|---:|---:|---:|---:|---:|
| API | 2 | 1 | 133,144 | 49,082 | 44,903 | $0.0844 |
| MCP | 2 | 1 | 8,024 | 11,624 | 3,535 | $0.0329 |

Holding the MCP session’s retrievals fixed, the direct host would send 8,357 bytes of tool results and the MCP host sent 8,024. The remaining workflow differences include the selected operations, tool definitions and repeated context.

## What to inspect next

Compare passage selection when a title and multiple patch notes mention adjacent versions. Include prior changes as deliberate distractors. Record whether the model selects the right version, section and source.
