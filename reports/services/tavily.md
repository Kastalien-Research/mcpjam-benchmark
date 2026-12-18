# Tavily and the limits of an extract

> **Follow-up.** This report preserves the original 2 API and 4 MCP passes. [Rechecking literal quotations](../measured.md#rechecking-the-earlier-study) brings the API to 3. The [new comparison](../measured.md) also includes fresh questions.

**On this workload, MCP completed two more jobs at lower recorded cost.** The two extra passes came from the Node.js task. One further MCP-only win on Python offset an API-only win on SQLite.

We tested `tavily-mcp@0.2.22` against the service’s own API using GPT-5.4 mini (2026-03-17). Each job had a hidden follow-up. A pass required the specified source, displayed support, accurate values, a correct decision and compliance with the task rules. These are three repeats of each of four development tasks. The findings apply to the selected tools, host and budget.

| Task | API passes | MCP passes | Both | API only | MCP only | Neither |
|---|---:|---:|---:|---:|---:|---:|
| Node.js domain restriction | 0/3 | 2/3 | 0 | 0 | 2 | 1 |
| Python regression | 1/3 | 2/3 | 1 | 0 | 1 | 1 |
| SQLite cutoff | 1/3 | 0/3 | 0 | 1 | 0 | 2 |
| Survey gap | 0/3 | 0/3 | 0 | 0 | 0 | 3 |
| All four | 2/12 | 4/12 | 1 | 1 | 3 | 7 |

| Path | Correct answers | Supported claims | Upstream calls | Input tokens | Input stops | Median seconds | Total | Per pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| API | 7/12 | 20/36 | 46 | 293,270 | 3 | 9.3 | $0.5404 | $0.2702 |
| MCP | 9/12 | 24/36 | 41 | 228,837 | 2 | 7.6 | $0.4279 | $0.1070 |

Correct answers include jobs with the right values and decision even when a citation failed. Median time covers the agent loop. Costs include failures and unresolved service reservations at the study rates. Per pass divides the entire path cost by its pass count.

## What the agent could see

The host offered `tavily_search` and `tavily_extract`. The API path returned 32 target passages and 31 reached the model. MCP returned 33, preserved all 33 in its text, and delivered 32 to the model. Both paths sent the native allowlist on all eight required searches per path.

On the second Node.js attempt the API agent gave the right version status using a Portuguese-locale URL. The request specified the English release page. The MCP agent satisfied both the fact and source requirements. Both paths failed the clean Node.js check. These paths made different calls, so the comparison cannot isolate a formatter advantage.

```sh
npm run services:replay -- --explain sv-releases-r2/tavily-runtime-api
npm run services:replay -- --explain sv-releases-r2/tavily-runtime-mcp
npm run services:replay -- --explain sv-audits-r1/tavily-gap-mcp
```

## What to test

The MCP agent correctly returned null for October in all three survey attempts and in the check. Its submitted quotation failed on every attempt. The underlying query-focused extracts contained the decisive noncollection phrase followed shortly by an omission marker. The agent filled in a plausible ending. The longer sentence could not be found intact in those retrieved sections. The partial excerpt already contained enough to substantiate the requested fact under the grading rule.

Keep extract boundaries visible and offer a way to return a precise contiguous span from the result. Test whether this reduces unsupported extensions and whether fetching the complete sentence is worth the extra input. The server faithfully carried the decisive phrase in these recordings.

## Cost and replication

Credit counts are estimates. Successful requests account for 47 API and 41 MCP credits under the study policy. Three API HTTP 400 responses carry a further $0.024 provision. The comparison still favors the MCP path on cost if all three cost nothing. The published package is the pinned npm release, using a local transport adapter for its hardcoded endpoint.

One additional model turn recovered no jobs here. Both MCP continuations answered unsuccessfully. All three API continuations asked for tools, so their eventual outcome is unknown. In the clean survey check the API alone passed.

[Study report](../services.md) · [Individual runs](../services.csv) · [Paired tables](../services-tables.md) · [Versions and prices](../../docs/services-plan.md) · [Verify locally](../../docs/services-reproduction.md)
