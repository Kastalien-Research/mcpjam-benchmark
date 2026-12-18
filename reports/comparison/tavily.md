# Tavily · Search through MCP

[Comparison](README.md) · [Interactive report](index.html) · [Experiment design](../../docs/comparison.md) · [Trial records](inventory.csv)

**Missing scores blocked review.** Every URL survived. The package omitted all 66 numeric scores and all 19 search request IDs. The domain and absolute date controls were forwarded. A reviewer could count the hits yet could not apply a threshold to the original scores.

Tested on 18 December 2026 with GPT-6.1 Terra and tavily-mcp 0.2.22. The agent had a persistent code workspace and access to this service only. Results apply to the installed package, its enabled tools and this host.

## What survives the interface?

| Search route | Domain | Date range | IDs delivered | URLs delivered | ID task, direct | ID task, MCP | With original |
|---|---|---|---:|---:|---:|---:|---:|
| Tavily | sent | sent | 0/19 | 66/66 | 2/2 | 0/2 | 2/2 |

“Sent” records exact values in an outgoing request against a local backend. “Absent” records controls unavailable in the tested tool schema. All corresponding direct requests forwarded these values. No live filtering guarantee follows from this test.

The ID and URL delivery columns use real searches from the earlier pilot. The direct rendering kept 19 IDs and 66 URLs from those same responses. The final three columns are separate controlled support tasks. Both URL checks passed in 6/6 trials. A receipt-based tool in the last arm could recover original JSON. That feature belongs to this experiment.

## Rebuilding the review queue

A reviewer needs the original positions of all results scoring at least **0.79**. A fresh search could change the list. We selected every multi-hit Tavily response from the pilot, then gave Terra each of three views in a fresh session. Only the third let it request the original JSON by receipt.

| Handoff | Correct count and receipt | Exact supported queue | Abstentions | Unsupported guesses | Original opened | Inference |
|---|---:|---:|---:|---:|---:|---:|
| Direct rendering | 7/7 | 7/7 | 0 | 0 | 0 | $0.034882 |
| Native MCP | 7/7 | 0/7 | 7 | 0 | 0 | $0.034205 |
| MCP + original | 7/7 | 7/7 | 0 | 0 | 7 | $0.065550 |

The seven lists contained 54 result occurrences, of which 13 qualified. Two lists correctly yielded an empty queue. The native agent returned **unknown** even on those two. Its abstentions followed the instructions and left the work unfinished. Across all 19 searches, 21 of 66 occurrences qualified, covering 13 of 40 distinct URLs. The score sets a hypothetical business rule. It does not measure truth.

Opening the original cost **$0.031345 more in model usage** than native MCP over seven handoffs. That buys back one supported decision per $0.004478 in extra inference, before storage and access costs. The direct rendering already had the scores. The experimental tool restores the whole original, so this test does not isolate the cost of adding only scores.

The missing scores were known before we designed this task. The [extension plan](../../docs/queue-plan.md) fixed selection and grading before these 21 sessions. Repeated lists and related searches remain in the denominator. This establishes a failure mode for work requiring those values. Customer prevalence is unknown. [Inspect the handoffs](queue.csv) · [Check the recorded scores](../../evidence/comparison/fields.json)

### A check that requires no model

In a separate local two-result fixture we changed only the first score from 0.8010035 to 0.7810035. The other score stayed at 0.77218723. At 0.79 the required queue switched from the first result to no results. **The serialized tool result and the complete MCP view were identical in both cases.** The direct rendering changed. Even an ideal reader could not distinguish these two cases from the MCP view alone. Changing the first URL instead changed both views, and replaying the original restored both exactly. [Inspect the raw pair and replies](../../evidence/comparison/contrasts.json) · [Run the comparison locally](../../docs/comparison.md#change-one-value)

## What did it cost to reach the same decision?

Terra first screened three SQLite releases by date. After submission it had to recognize two file hashes and a source identifier, classify all three and choose the eligible artifact. Each pass requires six supported facts and both correct decisions. The second round reversed which path went first.

| Order | Path | Pass | Supported | Ready / reused¹ | Searches / reads | Later requests | Input | Seconds | Inference | Service | Total |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1a | API | yes | 6/6 | 3 / 3 | 1 / 1 | 0 | 15,900 | 8.22 | $0.02173 | $0.01600 | $0.03773 |
| 1b | MCP | yes | 6/6 | 0 / 0 | 7 / 2 | 4 | 54,296 | 22.79 | $0.03566 | $0.07200 | $0.10766 |
| 2a | MCP | yes | 6/6 | 1 / 1 | 3 / 2 | 1 | 21,155 | 15.13 | $0.01508 | $0.04000 | $0.05508 |
| 2b | API | yes | 6/6 | 3 / 3 | 3 / 1 | 0 | 18,194 | 10.36 | $0.02489 | $0.03200 | $0.05688 |

¹ Ready counts later facts already available when the first answer was submitted. Reused counts earlier references actually cited in the follow-up. Each attempt has three opportunities. Seconds exclude server startup. 20 of 20 service operations needed fallback estimates.

**Both passed 2 · API alone 0 · MCP alone 0 · Neither 0.** Mean cost per completed job was $0.04731 through the API and $0.08137 through MCP. MCP minus API was +$0.06994 in the first order and −$0.00180 in the second.

The MCP agent made four extra requests after the inventory handoff in round one and one in round two. The direct agent made none. The second round reversed the cost difference. These live traces cannot establish that score loss caused those requests. One repeated case cannot distinguish the package's effect on live costs from differences in planning, service responses or timing. [Inspect each cited passage](claims.csv).

## How much did the interface itself add?

Before the first retrieval, the only difference in each matched model request was the tool list. Across 10 pairs on five tasks, the MCP menu added **470 input tokens** each time. The serialized tools occupied 1,665 bytes on the API path and 4,372 bytes on MCP. This includes the host's direct API guide, installed tool schemas and path-specific sandbox descriptions. The two inventory jobs took 6 generations through the API and 12 through MCP. Caching and subsequent choices affect the total charge. [First requests](openings.csv)

For the 14 inventory operations on the MCP path, we also held retrieval fixed. The original service responses totaled 76,006 bytes. Native tool replies totaled 72,904 bytes. After the host rendered these same observations with evidence references, the direct view used 81,900 bytes and the MCP view 79,639 bytes. These UTF-8 lengths measure representation size and cannot be used as token counts. [Same-response delivery sizes](deliveries.csv)

## What else did we check?

The previous [four-question Terra pilot](../terra/tavily.md) passed 8/8 API and 7/8 MCP attempts under the initial checker and 8/8 and 8/8 under its expanded rule. A separate replay across eight older tasks found 41/48 target facts upstream. The direct view exposed 41, the MCP view 41. These are separate checks and contribute no passes to the new inventory task.

## Recommended change and retest

Return each score beside its result and the service ID once per observation. If returning all fields is expensive, support reading the original by an authorized receipt with a documented lifetime.

Repeat the seven handoffs with only scores added back. Include two legitimate empty queues, verify the score-to-URL association and compare the input cost with reopening the full response.
