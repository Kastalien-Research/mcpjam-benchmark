# Perplexity · paired search report

[Full comparison](README.md) · [Interactive evidence](index.html) · [Method](../../docs/terra.md)

GPT-6.1 Terra used the direct Perplexity API and @perplexity-ai/mcp-server@1.5.0 on 16 matched jobs. This is a small sample on one host.

The original rule passed **15/16 API** and **15/16 MCP** attempts. The expanded check passed **16/16 API** and **16/16 MCP** on the same submissions. The API supported 47/48 individual claims under the original rule and MCP supported 47/48. Across all 16 jobs, MCP cost $0.1846 less (37.9% less) than the API. Both paths include model and service charges.

Before retrieval, MCP added 1,053 input tokens per [opening request](openings.csv). We verified that everything except the tool definitions matched within each pair. Later costs include the agent’s retrieval choices.

The first employment pair exposed two representation issues. The API cited the embedded version of the official August release. The MCP agent cited the opening December sentence. Both gave the correct rate. The expanded rule checks that exact alternate URL and the full rate-and-month clause.

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| All | 16 | 15 | 0 | 0 | 1 | 15/16 | 15/16 | 16/16 | 16/16 | $0.7885 |
| Round 1 | 8 | 7 | 0 | 0 | 1 | 7/8 | 7/8 | 8/8 | 8/8 | $0.4006 |
| Reversed order | 8 | 8 | 0 | 0 | 0 | 8/8 | 8/8 | 8/8 | 8/8 | $0.3879 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

## Cost per fully supported completion

| Sample | Path | Requests | Input tokens | Inference | Service | Total | Per pass | Per expanded pass |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Perplexity | API | 37 | 310,617 | $0.3185 | $0.1680 | $0.4865 | $0.0324 | $0.0304 |
| Perplexity | MCP | 42 | 221,663 | $0.1580 | $0.1440 | $0.3020 | $0.0201 | $0.0189 |

Per pass divides the entire path’s cost, including unsuccessful attempts, by its fully supported completions. Expanded uses the same spend with the alternate evidence check. Input counts include repeated context. These are reference costs, not account invoices.

## Did the server path preserve the required evidence?

Across 42 MCP calls with successful service responses, the original data contained 48 of 48 required facts by their deadlines. The direct rendering of those same responses exposed 48. The actual server path exposed 48. This diagnostic uses the expanded evidence check. It holds retrieved data fixed and says nothing about facts the agent never requested.

Across these calls the same service data occupied 153,561 bytes in the direct host and 156,482 bytes on the MCP path, including host-added references. The complete live sessions cost $0.4865 through the API and $0.3020 through MCP. Session costs also reflect differences in requests, cached input and reasoning.

## Individual pairs

| Task · round | First | Original | Alternate | Requests API / MCP | Total input API / MCP | Cost API / MCP |
|---|---|---|---|---:|---:|---:|
| SQLite 3.49 · 1 | API | Both | Both | 4 / 4 | 9400 / 14165 | $0.0282 / $0.0188 |
| Node.js 22 · 1 | MCP | Both | Both | 2 / 2 | 17227 / 13051 | $0.0270 / $0.0214 |
| Python 3.12 · 1 | API | Both | Both | 2 / 3 | 8153 / 12624 | $0.0189 / $0.0227 |
| BLS employment · 1 | MCP | Neither | Both | 2 / 2 | 33856 / 12140 | $0.0440 / $0.0206 |
| SQLite 3.49 · 2 | MCP | Both | Both | 2 / 4 | 7851 / 13815 | $0.0116 / $0.0185 |
| Node.js 22 · 2 | API | Both | Both | 2 / 2 | 17119 / 13077 | $0.0269 / $0.0173 |
| Python 3.12 · 2 | MCP | Both | Both | 2 / 2 | 8149 / 16338 | $0.0191 / $0.0171 |
| BLS employment · 2 | API | Both | Both | 2 / 3 | 37019 / 16877 | $0.0436 / $0.0166 |
| SQLite 3.43 · 1 | MCP | Both | Both | 3 / 3 | 7805 / 12013 | $0.0238 / $0.0259 |
| Node.js 24 · 1 | API | Both | Both | 2 / 2 | 18315 / 16654 | $0.0278 / $0.0246 |
| Python 3.9 · 1 | MCP | Both | Both | 2 / 2 | 10514 / 14657 | $0.0186 / $0.0118 |
| BLS prices · 1 | API | Both | Both | 2 / 4 | 33596 / 16963 | $0.0402 / $0.0263 |
| SQLite 3.43 · 2 | API | Both | Both | 3 / 3 | 8475 / 12445 | $0.0218 / $0.0105 |
| Node.js 24 · 2 | MCP | Both | Both | 2 / 2 | 18338 / 14431 | $0.0278 / $0.0185 |
| Python 3.9 · 2 | API | Both | Both | 2 / 2 | 7092 / 10706 | $0.0185 / $0.0154 |
| BLS prices · 2 | MCP | Both | Both | 3 / 2 | 67708 / 11707 | $0.0889 / $0.0160 |

Total input includes repeated context. It is a billing measure. The context limit applies to a single request. Dollar figures include 67 service requests charged at a reference estimate. The gateway blocked 0 requests.

## Review of every miss

### BLS employment · 1 · API

Alternate result **Pass**. Submitted decision "0.1", expected "0.1".

- **august** returned "4.3", the correct value. The original checker reported “wrong source”. The [cited passage](https://www.bls.gov/news.release/archives/empsit_09052025.htm?embed=true) contained “unemployment rate, at 4.3 percent”. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-bls-r1.json) under terra-bls-r1-perplexity-employment-api.

### BLS employment · 1 · MCP

Alternate result **Pass**. Submitted decision "0.1", expected "0.1".

- **december** returned "4.4", the correct value. The original checker reported “passage does not establish this fact”. The [cited passage](https://www.bls.gov/news.release/archives/empsit_01092026.htm) contained “unemployment rate (4.4 percent) changed little in December”. The alternate rule accepts this citation.

[Check the recorded batch](../../evidence/terra/terra-bls-r1.json) under terra-bls-r1-perplexity-employment-mcp.

## Largest difference in input volume

The largest absolute difference in billed input occurred on **BLS prices · 2**. The two agents selected their own requests. The full message totals below include computation results and the host’s reference IDs.

| Path | Searches | Reads | Tool output bytes | Total input tokens | Peak input tokens | Cost |
|---|---:|---:|---:|---:|---:|---:|
| API | 2 | 1 | 130,422 | 67,708 | 54,140 | $0.0889 |
| MCP | 2 | 0 | 6,013 | 11,707 | 3,889 | $0.0160 |

Holding the MCP session’s retrievals fixed, the direct host would send 5,925 bytes of tool results and the MCP host sent 6,013. The remaining workflow differences include the selected operations, tool definitions and repeated context.

## What to inspect next

Compare canonical and embedded archive pages with identical source data, and introduce a second release with a different value. Require evidence of the specific reporting month on each path.
