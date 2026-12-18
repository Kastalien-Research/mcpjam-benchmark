# Exa · Search through MCP

[Comparison](README.md) · [Interactive report](index.html) · [Experiment design](../../docs/comparison.md) · [Trial records](inventory.csv)

**Tool selection changes what can be audited.** The basic search kept every result URL but no service request IDs. Advanced search kept both. Only the advanced schema exposed the tested domain and publication window together. Both tools are available in this installation.

Tested on 18 December 2026 with GPT-6.1 Terra and exa-mcp-server 3.5.1. The agent had a persistent code workspace and access to this service only. Results apply to the installed package, its enabled tools and this host.

## What survives the interface?

| Search route | Domain | Date range | IDs delivered | URLs delivered | ID task, direct | ID task, MCP | With original |
|---|---|---|---:|---:|---:|---:|---:|
| Exa basic | absent | absent | 0/12 | 24/24 | 2/2 | 0/2 | 2/2 |
| Exa advanced | sent | sent | 4/4 | 20/20 | 2/2 | 2/2 | 2/2 |

“Sent” records exact values in an outgoing request against a local backend. “Absent” records controls unavailable in the tested tool schema. All corresponding direct requests forwarded these values. No live filtering guarantee follows from this test.

The ID and URL delivery columns use real searches from the earlier pilot. The direct rendering kept 16 IDs and 44 URLs from those same responses. The final three columns are separate controlled support tasks. Both URL checks passed in 12/12 trials. A receipt-based tool in the last arm could recover original JSON. That feature belongs to this experiment.

## What did it cost to reach the same decision?

Terra first screened three SQLite releases by date. After submission it had to recognize two file hashes and a source identifier, classify all three and choose the eligible artifact. Each pass requires six supported facts and both correct decisions. The second round reversed which path went first.

| Order | Path | Pass | Supported | Ready / reused¹ | Searches / reads | Later requests | Input | Seconds | Inference | Service | Total |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1a | API | yes | 6/6 | 0 / 0 | 3 / 1 | 1 | 31,525 | 14.00 | $0.03108 | $0.02400 | $0.05508 |
| 1b | MCP | yes | 6/6 | 1 / 0 | 1 / 2 | 1 | 22,277 | 14.54 | $0.01923 | $0.01200 | $0.03123 |
| 2a | MCP | yes | 6/6 | 1 / 0 | 1 / 2 | 1 | 19,392 | 13.15 | $0.01302 | $0.01200 | $0.02502 |
| 2b | API | yes | 6/6 | 3 / 3 | 3 / 0 | 0 | 26,149 | 10.01 | $0.03461 | $0.02100 | $0.05561 |

¹ Ready counts later facts already available when the first answer was submitted. Reused counts earlier references actually cited in the follow-up. Each attempt has three opportunities. Seconds exclude server startup. 0 of 13 service operations needed fallback estimates.

**Both passed 2 · API alone 0 · MCP alone 0 · Neither 0.** Mean cost per completed job was $0.05535 through the API and $0.02812 through MCP. MCP minus API was −$0.02386 in the first order and −$0.03059 in the second.

Terra used fewer searches through MCP in both orders. The direct path reused three earlier inventory witnesses. The MCP path had two ready but cited later passages for all six checks. One repeated case cannot distinguish the package's effect on live costs from differences in planning, service responses or timing. [Inspect each cited passage](claims.csv).

## How much did the interface itself add?

Before the first retrieval, the only difference in each matched model request was the tool list. Across 10 pairs on five tasks, the MCP menu added **846 input tokens** each time. The serialized tools occupied 1,882 bytes on the API path and 7,129 bytes on MCP. This includes the host's direct API guide, installed tool schemas and path-specific sandbox descriptions. The two inventory jobs took 7 generations through the API and 10 through MCP. Caching and subsequent choices affect the total charge. [First requests](openings.csv)

For the 6 inventory operations on the MCP path, we also held retrieval fixed. The original service responses totaled 44,676 bytes. Native tool replies totaled 42,290 bytes. After the host rendered these same observations with evidence references, the direct view used 48,202 bytes and the MCP view 45,736 bytes. These UTF-8 lengths measure representation size and cannot be used as token counts. [Same-response delivery sizes](deliveries.csv)

## What else did we check?

The previous [four-question Terra pilot](../terra/exa.md) passed 6/8 API and 6/8 MCP attempts under the initial checker and 8/8 and 8/8 under its expanded rule. A separate replay across eight older tasks found 47/48 target facts upstream. The direct view exposed 47, the MCP view 47. These are separate checks and contribute no passes to the new inventory task.

## Recommended change and retest

Explain when to choose advanced search in the basic tool description. Expose the request ID in a small structured field on both paths.

Give the agent a dated domain search followed by a support escalation. Randomize the tool descriptions. Track advanced-tool selection, evidence coverage and traceable IDs.
