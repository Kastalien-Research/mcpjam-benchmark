# Firecrawl · Search through MCP

[Comparison](README.md) · [Interactive report](index.html) · [Experiment design](../../docs/comparison.md) · [Trial records](inventory.csv)

**All search IDs survived, including empty replies.** Search preserved all eight IDs and all 30 URLs. Four searches returned no hits. Empty replies still carried a way to trace the request. The tested domain and custom date range both reached the service.

Tested on 18 December 2026 with GPT-6.1 Terra and firecrawl-mcp 3.43.0. The agent had a persistent code workspace and access to this service only. Results apply to the installed package, its enabled tools and this host.

## What survives the interface?

| Search route | Domain | Date range | IDs delivered | URLs delivered | ID task, direct | ID task, MCP | With original |
|---|---|---|---:|---:|---:|---:|---:|
| Firecrawl | sent | sent | 8/8 | 30/30 | 2/2 | 2/2 | 2/2 |

“Sent” records exact values in an outgoing request against a local backend. “Absent” records controls unavailable in the tested tool schema. All corresponding direct requests forwarded these values. No live filtering guarantee follows from this test.

The ID and URL delivery columns use real searches from the earlier pilot. The direct rendering kept 8 IDs and 30 URLs from those same responses. The final three columns are separate controlled support tasks. Both URL checks passed in 6/6 trials. A receipt-based tool in the last arm could recover original JSON. That feature belongs to this experiment.

## What did it cost to reach the same decision?

Terra first screened three SQLite releases by date. After submission it had to recognize two file hashes and a source identifier, classify all three and choose the eligible artifact. Each pass requires six supported facts and both correct decisions. The second round reversed which path went first.

| Order | Path | Pass | Supported | Ready / reused¹ | Searches / reads | Later requests | Input | Seconds | Inference | Service | Total |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1a | MCP | yes | 6/6 | 3 / 3 | 1 / 3 | 0 | 27,345 | 15.60 | $0.02884 | $0.01500 | $0.04384 |
| 1b | API | yes | 6/6 | 3 / 3 | 1 / 3 | 0 | 16,737 | 10.31 | $0.02323 | $0.01500 | $0.03823 |
| 2a | API | yes | 6/6 | 3 / 3 | 1 / 3 | 0 | 16,705 | 11.51 | $0.02308 | $0.01500 | $0.03808 |
| 2b | MCP | yes | 6/6 | 3 / 3 | 1 / 3 | 0 | 28,894 | 11.93 | $0.02317 | $0.02500 | $0.04817 |

¹ Ready counts later facts already available when the first answer was submitted. Reused counts earlier references actually cited in the follow-up. Each attempt has three opportunities. Seconds exclude server startup. 0 of 16 service operations needed fallback estimates.

**Both passed 2 · API alone 0 · MCP alone 0 · Neither 0.** Mean cost per completed job was $0.03815 through the API and $0.04600 through MCP. MCP minus API was +$0.00561 in the first order and +$0.01010 in the second.

Both interfaces used one search and three reads per attempt. Each reused all three inventory passages in each order. The agent received more input through MCP both times. In round two, the service component also increased from $0.015 to $0.025 despite the same request count. One repeated case cannot distinguish the package's effect on live costs from differences in planning, service responses or timing. [Inspect each cited passage](claims.csv).

## How much did the interface itself add?

Before the first retrieval, the only difference in each matched model request was the tool list. Across 10 pairs on five tasks, the MCP menu added **2,261 input tokens** each time. The serialized tools occupied 1,567 bytes on the API path and 13,678 bytes on MCP. This includes the host's direct API guide, installed tool schemas and path-specific sandbox descriptions. The two inventory jobs took 6 generations through the API and 8 through MCP. Caching and subsequent choices affect the total charge. [First requests](openings.csv)

For the 8 inventory operations on the MCP path, we also held retrieval fixed. The original service responses totaled 48,648 bytes. Native tool replies totaled 100,390 bytes. After the host rendered these same observations with evidence references, the direct view used 51,800 bytes and the MCP view 51,821 bytes. That is a net difference of just 21 bytes. The host collapses equivalent text and structured output before the model sees it. Counting both on the wire would overstate the input cost. These UTF-8 lengths measure representation size and cannot be used as token counts. [Same-response delivery sizes](deliveries.csv)

## What else did we check?

The previous [four-question Terra pilot](../terra/firecrawl.md) passed 6/8 API and 7/8 MCP attempts under the initial checker and 8/8 and 8/8 under its expanded rule. A separate replay across eight older tasks found 48/48 target facts upstream. The direct view exposed 48, the MCP view 48. Two old histories lacked a final submission. Evidence availability does not repair a missing answer. The old 6/12 versus 1/12 result used a different runner and cannot establish a Firecrawl effect. These are separate checks and contribute no passes to the new inventory task.

## Recommended change and retest

Keep the ID on empty results. Test a shorter tool menu. It added 2,261 opening tokens in every pair, while the host removed duplicate content from replies.

Keep the operation set and backend fixed. Compare full and compact tool descriptions. Check argument validity, tool selection, cited decisions, input tokens, cache charges and turns.
