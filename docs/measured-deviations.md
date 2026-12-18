# Measured admission study log

The [plan](measured-plan.md) and the first live code were frozen at `9d49522`. This log is separate so the original rules stay readable.

## First control

The runner lost the first attempt to dispatch the Firecrawl MCP SQLite task after a single model response. No Firecrawl request was billed. The original exception handler reported only a generic error. The first five completed records were kept. The remaining assignments resumed in order. Include $0.0012963 in interrupted work. Retain the pair, show the control result without it as a sensitivity check, and leave the cause unknown. Commit `f3378f7` added private failed-session capture and an error boundary so another occurrence could be diagnosed.

## First fresh round

Before round two, all 64 fresh assignments, eight control assignments and four excluded pilot assignments were complete. All 17 executed count checks matched model usage, one further request was genuinely too large, and no request was blocked locally. The 506 checks on MCP reply content and 40 direct-response display comparisons reconstructed successfully. One upstream Exa HTTP 400 was retained. Its search recovered within budget. Agent instructions, schemas, admission and grading stayed fixed.

The first employment block showed seven rejected October quotations spanning a box border. Keep the strict scores. A separate post hoc diagnostic, implemented in `85d4569`, removes only paired vertical bars separated by whitespace in BLS prose. It also reports a second explicit noncollection clause from the earlier Employment Situation release. It still requires the submitted wording in a single source, in MCP text where relevant and in a timely display. The other diagnostic replaces a submitted decision string using only the submitted values and the task's deterministic rule. Neither diagnostic changes the primary comparison.

## Second control, before resuming

The seventh job, `ma-control-2/firecrawl-registry-mcp`, stopped after its first model generation. The agent supplied both `research` and `developer` to `firecrawl_search`. The published schema lists both categories. The pinned server rejected the combination with a JSON-RPC invalid-parameters error before issuing any upstream call. The client discarded its explanation and treated this as a transport exception. A credential-free reproduction with the exact saved request confirmed the behavior. The evidence for the first control is insufficient to attribute its interruption to this same cause.

For the remainder, preserve the SDK's invalid-parameters message as a failed tool action only when its numeric code is `-32602` and neither the service nor the result recorder was reached. Tag the host's error representation explicitly. Charge the action, preserve the message and allow ordinary recovery within the original limits. Other thrown failures still invalidate the assignment. This change applies to all pinned servers. Completed assignments stay fixed.

For this interrupted job, restore the original generation and its charge exactly once. Its receipt shows 2,890 input, 1,664 cached and 47 output tokens, costing $0.0012558. Include the original 839 ms in agent time, excluding investigation downtime. Verify the same first request, repeat only the local validation with upstream access disabled and require the error to reproduce before another model turn. The saved invalid session has SHA-256 digest `bbcf8eef59165883e93a989999f5442bd2b7ef0ea4be82c6d26808954ff0b015` under the project's JSON digest convention. This recovery passed a dry run with the saved call and simulated subsequent answers. Report controls both with and without the two interrupted pairs.

The old-gate and old-citation replay estimates only those two interventions on the recorded histories. It keeps the handling of tool errors fixed.

## Second control, after resuming

At `b562f97` the local rejection reproduced. With the original error text in view the agent retried with just `developer`, then read all three SQLite logs. Its final request needed 10,250 input tokens with 39,278 still available. Both paths passed. The restored generation appears once in the six model calls. Both interrupted pairs in the first two controls ended with two passes. The ledger matched all eight jobs and showed no extra charge for restoring the original opening.
