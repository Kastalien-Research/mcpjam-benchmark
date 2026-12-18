# Perplexity and where a URL appears

**The API agent returned the correct values and decision on all twelve jobs. Five failed the evidence requirement.** The MCP agent received all required passages in all twelve jobs. Four jobs stopped before a final answer. These failures call for different fixes.

We tested `@perplexity-ai/mcp-server@1.5.0` against the service’s own API using GPT-5.4 mini (2026-03-17). Each job had a hidden follow-up. A pass required the specified source, displayed support, accurate values, a correct decision and compliance with the task rules. These are three repeats of each of four development tasks. The findings apply to the selected tools, host and budget.

| Task | API passes | MCP passes | Both | API only | MCP only | Neither |
|---|---:|---:|---:|---:|---:|---:|
| Node.js domain restriction | 3/3 | 1/3 | 1 | 2 | 0 | 0 |
| Python regression | 1/3 | 0/3 | 0 | 1 | 0 | 2 |
| SQLite cutoff | 3/3 | 3/3 | 3 | 0 | 0 | 0 |
| Survey gap | 0/3 | 1/3 | 0 | 0 | 1 | 2 |
| All four | 7/12 | 5/12 | 4 | 3 | 1 | 4 |

| Path | Correct answers | Supported claims | Upstream calls | Input tokens | Input stops | Median seconds | Total | Per pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| API | 12/12 | 25/36 | 38 | 261,936 | 0 | 6.4 | $0.2319 | $0.0331 |
| MCP | 8/12 | 24/36 | 39 | 299,149 | 4 | 6.6 | $0.2230 | $0.0446 |

Correct answers include jobs with the right values and decision even when a citation failed. Median time covers the agent loop. Costs include failures and unresolved service reservations at the study rates. Per pass divides the entire path cost by its pass count.

## What the agent could see

The selected tools were `perplexity_search` and `perplexity_context`. Both paths made six required domain-restricted searches apiece. The API agent tried `/context` twice across the Python jobs. Its guide specified `/v1/context`. The runner declined the two requests locally. Each job continued.

In all three API survey runs the agent displayed the returned JSON directly. Two responses contained roughly 124 KB and 129 KB each. The first 12,288 bytes included the requested text, while the source URL occurred much later. A URL in the prompt could help the agent state the right answer. The evidence rule required that the agent also receive the URL together with its supporting passage from a returned document.

The API path prepared 27 of 36 required URL and passage pairs. MCP prepared 36 of 36. The nine missing API instances are the three survey fields repeated three times. The MCP agent passed the first survey job and the clean survey check. The API failed both on support.

```sh
npm run services:replay -- --explain sv-audits-r1/perplexity-gap-api
npm run services:replay -- --explain sv-audits-r1/perplexity-gap-mcp
node src/services/replay.ts --order
```

## What to test

Put the URL ahead of long text in the host display. We tested that exact transformation on every eligible direct response whose serialized JSON matched the original display up to the limit. We verified identical parsed values, item order and byte length. Moving location fields earlier brought all nine survey instances into view. Across 31 eligible Perplexity displays, ten changed the visibility of at least one target. Thirteen target occurrences appeared and none disappeared. Four of those gains occurred outside the survey and can duplicate information obtained elsewhere. See the [display comparison](../services-url-order.csv).

This is evidence for an inexpensive way to improve visibility. A live test would have to measure what the agent subsequently cites. The order experiment changed no grades.

The separate one-turn test recovered two MCP Node.js attempts. The comparison then tied at seven passes per path. In the clean Node.js check neither path passed. The API gave a wrong decision after supporting all three facts and the MCP agent stopped at input admission.

[Study report](../services.md) · [Individual runs](../services.csv) · [Paired tables](../services-tables.md) · [Versions and prices](../../docs/services-plan.md) · [Verify locally](../../docs/services-reproduction.md)
