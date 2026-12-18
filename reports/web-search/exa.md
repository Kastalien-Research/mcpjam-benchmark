# Exa · paired search report

[Full comparison](README.md) · [Interactive evidence](index.html) · [Method](../../docs/terra.md)

GPT-6.1 Terra used the direct Exa API and exa-mcp-server@3.5.1 on 16 matched jobs. This is a small sample on one host.

The original rule passed **14/16 API** and **14/16 MCP** attempts. The expanded check passed **16/16 API** and **16/16 MCP** on the same submissions. The API supported 46/48 individual claims under the original rule and MCP supported 46/48. Across all 16 jobs, MCP cost $0.2863 less (40.1% less) than the API. Both paths include model and service charges.

Before retrieval, MCP added 846 input tokens per [opening request](openings.csv). We verified that everything except the tool definitions matched within each pair. Later costs include the agent’s retrieval choices.

On the first employment task, both paths cited the same unemployment-rate row from Summary table A. The original rule expected prose. The table includes both the rate and the month, even in the shortened MCP result. The expanded check accepts the cited cell while still requiring separate evidence for the October gap.

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| All | 16 | 14 | 0 | 0 | 2 | 14/16 | 14/16 | 16/16 | 16/16 | $1.1424 |
| Round 1 | 8 | 7 | 0 | 0 | 1 | 7/8 | 7/8 | 8/8 | 8/8 | $0.4957 |
| Reversed order | 8 | 7 | 0 | 0 | 1 | 7/8 | 7/8 | 8/8 | 8/8 | $0.6467 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

## Cost per fully supported completion

| Sample | Path | Requests | Input tokens | Inference | Service | Total | Per pass | Per expanded pass |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Exa | API | 38 | 489,639 | $0.4864 | $0.2280 | $0.7144 | $0.0510 | $0.0446 |
| Exa | MCP | 38 | 286,092 | $0.2241 | $0.2040 | $0.4281 | $0.0306 | $0.0268 |

Per pass divides the entire path’s cost, including unsuccessful attempts, by its fully supported completions. Expanded uses the same spend with the alternate evidence check. Input counts include repeated context. These are reference costs, not account invoices.

## Did the server path preserve the required evidence?

Across 38 MCP calls with successful service responses, the original data contained 48 of 48 required facts by their deadlines. The direct rendering of those same responses exposed 48. The actual server path exposed 48. This diagnostic uses the expanded evidence check. It holds retrieved data fixed and says nothing about facts the agent never requested.

Across these calls the same service data occupied 279,126 bytes in the direct host and 270,845 bytes on the MCP path, including host-added references. The complete live sessions cost $0.7144 through the API and $0.4281 through MCP. Session costs also reflect differences in requests, cached input and reasoning.

## Individual pairs

| Task · round | First | Original | Alternate | Requests API / MCP | Total input API / MCP | Cost API / MCP |
|---|---|---|---|---:|---:|---:|
| SQLite 3.49 · 1 | MCP | Both | Both | 4 / 4 | 21130 / 12488 | $0.0457 / $0.0351 |
| Node.js 22 · 1 | API | Both | Both | 2 / 2 | 25066 / 24112 | $0.0384 / $0.0364 |
| Python 3.12 · 1 | MCP | Both | Both | 2 / 2 | 8689 / 7875 | $0.0236 / $0.0207 |
| BLS employment · 1 | API | Neither | Both | 2 / 2 | 22287 / 11106 | $0.0317 / $0.0237 |
| SQLite 3.49 · 2 | API | Both | Both | 3 / 2 | 18879 / 11190 | $0.0356 / $0.0153 |
| Node.js 22 · 2 | MCP | Both | Both | 2 / 2 | 42745 / 22426 | $0.0534 / $0.0304 |
| Python 3.12 · 2 | API | Both | Both | 2 / 2 | 8652 / 10350 | $0.0234 / $0.0177 |
| BLS employment · 2 | MCP | Neither | Both | 2 / 3 | 220571 / 20172 | $0.2251 / $0.0323 |
| SQLite 3.43 · 1 | API | Both | Both | 4 / 2 | 18844 / 11244 | $0.0425 / $0.0191 |
| Node.js 24 · 1 | MCP | Both | Both | 2 / 2 | 20632 / 49374 | $0.0348 / $0.0574 |
| Python 3.9 · 1 | API | Both | Both | 2 / 3 | 7676 / 12683 | $0.0226 / $0.0187 |
| BLS prices · 1 | MCP | Both | Both | 2 / 2 | 13586 / 15646 | $0.0223 / $0.0232 |
| SQLite 3.43 · 2 | MCP | Both | Both | 3 / 3 | 18111 / 12513 | $0.0343 / $0.0242 |
| Node.js 24 · 2 | API | Both | Both | 2 / 2 | 20069 / 34199 | $0.0346 / $0.0410 |
| Python 3.9 · 2 | MCP | Both | Both | 2 / 3 | 7724 / 16496 | $0.0227 / $0.0150 |
| BLS prices · 2 | API | Both | Both | 2 / 2 | 14978 / 14218 | $0.0239 / $0.0179 |

Total input includes repeated context. It is a billing measure. The context limit applies to a single request. Dollar figures include 0 service requests charged at a reference estimate. The gateway blocked 0 requests.

## Review of every miss

### BLS employment · 1 · API

Alternate result **Pass**. Submitted decision "0.1", expected "0.1".

- **december** returned "4.4", the correct value. The original checker reported “passage does not establish this fact”. The [cited table](https://www.bls.gov/news.release/archives/empsit_01092026.htm) identifies December 2025 in the column header and 4.4 in the unemployment-rate row. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-bls-r1.json) under terra-bls-r1-exa-employment-api.

### BLS employment · 1 · MCP

Alternate result **Pass**. Submitted decision "0.1", expected "0.1".

- **december** returned "4.4", the correct value. The original checker reported “passage does not establish this fact”. The [cited table](https://www.bls.gov/news.release/archives/empsit_01092026.htm) identifies December 2025 in the column header and 4.4 in the unemployment-rate row. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-bls-r1.json) under terra-bls-r1-exa-employment-mcp.

### BLS employment · 2 · API

Alternate result **Pass**. Submitted decision "0.1", expected "0.1".

- **december** returned "4.4", the correct value. The original checker reported “passage does not establish this fact”. The [cited table](https://www.bls.gov/news.release/archives/empsit_01092026.htm) identifies December 2025 in the column header and 4.4 in the unemployment-rate row. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-extension-r2.json) under terra-extension-r2-exa-employment-api.

### BLS employment · 2 · MCP

Alternate result **Pass**. Submitted decision "0.1", expected "0.1".

- **december** returned "4.4", the correct value. The original checker reported “passage does not establish this fact”. The [cited table](https://www.bls.gov/news.release/archives/empsit_01092026.htm) identifies December 2025 in the column header and 4.4 in the unemployment-rate row. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-extension-r2.json) under terra-extension-r2-exa-employment-mcp.

## Largest difference in input volume

The largest absolute difference in billed input occurred on **BLS employment · 2**. The two agents selected their own requests. The full message totals below include computation results and the host’s reference IDs.

| Path | Searches | Reads | Tool output bytes | Total input tokens | Peak input tokens | Cost |
|---|---:|---:|---:|---:|---:|---:|
| API | 2 | 0 | 282,016 | 220,571 | 110,840 | $0.2251 |
| MCP | 2 | 1 | 36,935 | 20,172 | 12,861 | $0.0323 |

Holding the MCP session’s retrievals fixed, the direct host would send 37,741 bytes of tool results and the MCP host sent 36,935. The remaining workflow differences include the selected operations, tool definitions and repeated context.

## What to inspect next

Test whether a server preserves rows and their column headers when a requested table is longer than the default extract. Measure how often an additional fetch restores a lost association.
