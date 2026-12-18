# Perplexity · Search through MCP

[Comparison](README.md) · [Interactive report](index.html) · [Experiment design](../../docs/comparison.md) · [Trial records](inventory.csv)

**A support request needs a service identifier.** Every result URL survived. The native reply omitted the search ID on all 17 captured calls. The tested search tool forwarded a domain filter but exposed neither absolute date boundary. A relative recency selection cannot express every historic interval.

Tested on 18 December 2026 with GPT-6.1 Terra and @perplexity-ai/mcp-server 1.5.0. The agent had a persistent code workspace and access to this service only. Results apply to the installed package, its enabled tools and this host.

## What survives the interface?

| Search route | Domain | Date range | IDs delivered | URLs delivered | ID task, direct | ID task, MCP | With original |
|---|---|---|---:|---:|---:|---:|---:|
| Perplexity | sent | absent | 0/17 | 36/36 | 2/2 | 0/2 | 2/2 |

“Sent” records exact values in an outgoing request against a local backend. “Absent” records controls unavailable in the tested tool schema. All corresponding direct requests forwarded these values. No live filtering guarantee follows from this test.

The ID and URL delivery columns use real searches from the earlier pilot. The direct rendering kept 17 IDs and 36 URLs from those same responses. The final three columns are separate controlled support tasks. Both URL checks passed in 6/6 trials. A receipt-based tool in the last arm could recover original JSON. That feature belongs to this experiment.

## What did it cost to reach the same decision?

Terra first screened three SQLite releases by date. After submission it had to recognize two file hashes and a source identifier, classify all three and choose the eligible artifact. Each pass requires six supported facts and both correct decisions. The second round reversed which path went first.

| Order | Path | Pass | Supported | Ready / reused¹ | Searches / reads | Later requests | Input | Seconds | Inference | Service | Total |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1a | MCP | yes | 6/6 | 3 / 3 | 3 / 0 | 0 | 12,969 | 9.22 | $0.01609 | $0.01500 | $0.03109 |
| 1b | API | yes | 6/6 | 3 / 3 | 3 / 1 | 0 | 20,500 | 9.48 | $0.02790 | $0.01800 | $0.04590 |
| 2a | API | yes | 6/6 | 3 / 3 | 1 / 1 | 0 | 12,596 | 9.64 | $0.01768 | $0.00800 | $0.02568 |
| 2b | MCP | yes | 6/6 | 3 / 3 | 3 / 1 | 0 | 22,930 | 11.38 | $0.02115 | $0.00900 | $0.03015 |

¹ Ready counts later facts already available when the first answer was submitted. Reused counts earlier references actually cited in the follow-up. Each attempt has three opportunities. Seconds exclude server startup. 10 of 13 service operations needed fallback estimates.

**Both passed 2 · API alone 0 · MCP alone 0 · Neither 0.** Mean cost per completed job was $0.03579 through the API and $0.03062 through MCP. MCP minus API was −$0.01481 in the first order and +$0.00447 in the second.

Both paths had all six later citations ready and reused them. The path with lower cost switched between the two runs. Both the number of reads and the volume of input varied. One repeated case cannot distinguish the package's effect on live costs from differences in planning, service responses or timing. [Inspect each cited passage](claims.csv).

## How much did the interface itself add?

Before the first retrieval, the only difference in each matched model request was the tool list. Across 10 pairs on five tasks, the MCP menu added **1,053 input tokens** each time. The serialized tools occupied 1,603 bytes on the API path and 6,877 bytes on MCP. This includes the host's direct API guide, installed tool schemas and path-specific sandbox descriptions. The two inventory jobs took 6 generations through the API and 7 through MCP. Caching and subsequent choices affect the total charge. [First requests](openings.csv)

For the 7 inventory operations on the MCP path, we also held retrieval fixed. The original service responses totaled 36,025 bytes. Native tool replies totaled 72,158 bytes. After the host rendered these same observations with evidence references, the direct view used 37,320 bytes and the MCP view 37,699 bytes. These UTF-8 lengths measure representation size and cannot be used as token counts. [Same-response delivery sizes](deliveries.csv)

## What else did we check?

The previous [four-question Terra pilot](../terra/perplexity.md) passed 7/8 API and 7/8 MCP attempts under the initial checker and 8/8 and 8/8 under its expanded rule. A separate replay across eight older tasks found 48/48 target facts upstream. The direct view exposed 48, the MCP view 48. These are separate checks and contribute no passes to the new inventory task.

## Recommended change and retest

Expose the service request ID alongside results. Offer explicit start and end dates when supported, with their accepted formats and boundary semantics.

Run a support escalation and a historical query with a required domain. Check the exact outgoing filter values separately from the dates on the pages returned.
