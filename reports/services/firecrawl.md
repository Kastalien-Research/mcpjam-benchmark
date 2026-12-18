# Firecrawl and the cost of stopping early

> **Follow-up.** The 6 versus 1 result below used a conservative input forecast. [The measured comparison](../measured.md) checks threatened requests against the actual budget and separates the repeat of these four questions from eight fresh ones.

**The original comparison gave the API six passes and MCP one.** Five MCP attempts stopped at input admission. One subsequent model call with the same evidence recovered three of them. The host policy accounts for a meaningful part of the observed gap.

We tested `firecrawl-mcp@3.43.0` against the service’s own API using GPT-5.4 mini (2026-03-17). Each job had a hidden follow-up. A pass required the specified source, displayed support, accurate values, a correct decision and compliance with the task rules. These are three repeats of each of four development tasks. The findings apply to the selected tools, host and budget.

| Task | API passes | MCP passes | Both | API only | MCP only | Neither |
|---|---:|---:|---:|---:|---:|---:|
| Node.js domain restriction | 1/3 | 0/3 | 0 | 1 | 0 | 2 |
| Python regression | 0/3 | 0/3 | 0 | 0 | 0 | 3 |
| SQLite cutoff | 2/3 | 1/3 | 1 | 1 | 0 | 1 |
| Survey gap | 3/3 | 0/3 | 0 | 3 | 0 | 0 |
| All four | 6/12 | 1/12 | 1 | 5 | 0 | 6 |

| Path | Correct answers | Supported claims | Upstream calls | Input tokens | Input stops | Median seconds | Total | Per pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| API | 11/12 | 23/36 | 45 | 246,236 | 1 | 12.5 | $0.3993 | $0.0666 |
| MCP | 5/12 | 18/36 | 34 | 287,408 | 5 | 8.1 | $0.2846 | $0.2846 |

Correct answers include jobs with the right values and decision even when a citation failed. Median time covers the agent loop. Costs include failures and unresolved service reservations at the study rates. Per pass divides the entire path cost by its pass count.

## What the agent could see

The selected tools were `firecrawl_search` and `firecrawl_scrape`. The API and MCP each obtained 35 of 36 target passages. All 35 survived in MCP text, but only 26 reached a later model request. On the API path 31 reached the model. Firecrawl reported 60 API credits and 39 MCP credits in the primary comparison. An early stop can reduce both cost and useful output.

Every Node.js job used the required native restriction. The original host stopped all three MCP jobs before a final answer. With one more turn the second and third passed. The same intervention recovered one Python job. The API gained no passes. The revised counts under that limited change are 6 and 4. One MCP job requested another tool.

## A wrong decision after correct verification

The first two MCP SQLite jobs supplied all three dates with supporting passages. Both included the October 21 release in a list ending September 30. The third got the cutoff right. The error is observable after successful retrieval and citation. A deterministic date filter on the submitted values would have caught both inclusions.

```sh
npm run services:replay -- --explain sv-audits-r1/firecrawl-registry-mcp
npm run services:replay -- --explain sv-audits-r3/firecrawl-registry-mcp
```

The clean survey check is a useful counterexample. The first and third primary MCP survey attempts and the check share the same opening answer and both display hashes, beginning `a651dbed3` and `52c69970b`. The original attempts changed a quotation. The clean attempt copied the longer sentence accurately and passed. The API likewise passed the survey check. Both paths failed the clean Node.js check.

## What to test

Use measured token counts before denying a turn and verify the cutoff mechanically after submission. Test these changes independently. The second can prevent a false inclusion even when the search and citations are already correct.

Two additional Node.js pairs are quarantined in the [plan](../../docs/services-plan.md#local-admission-correction-after-the-first-releases-batch). Our local policy rejected standard highlights and developer category options. The final replacement pair stayed in the comparison even though neither path passed. Four other local API denials involved SQLite draft URLs outside the approved release-log path. We retained those attempts.

[Study report](../services.md) · [Individual runs](../services.csv) · [Paired tables](../services-tables.md) · [Versions and prices](../../docs/services-plan.md) · [Verify locally](../../docs/services-reproduction.md)
