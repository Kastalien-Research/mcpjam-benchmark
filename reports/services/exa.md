# Exa and the source of a quotation

**On the survey audit, the API passed all three times and MCP passed none.** On the other three tasks together, the API passed six of nine and MCP passed seven. A different mix of research questions would change this comparison.

We tested `exa-mcp-server@3.5.1` against the service’s own API using GPT-5.4 mini (2026-03-17). Each job had a hidden follow-up. A pass required the specified source, displayed support, accurate values, a correct decision and compliance with the task rules. These are three repeats of each of four development tasks. The findings apply to the selected tools, host and budget.

| Task | API passes | MCP passes | Both | API only | MCP only | Neither |
|---|---:|---:|---:|---:|---:|---:|
| Node.js domain restriction | 3/3 | 3/3 | 3 | 0 | 0 | 0 |
| Python regression | 1/3 | 2/3 | 1 | 0 | 1 | 1 |
| SQLite cutoff | 2/3 | 2/3 | 2 | 0 | 0 | 1 |
| Survey gap | 3/3 | 0/3 | 0 | 3 | 0 | 0 |
| All four | 9/12 | 7/12 | 6 | 3 | 1 | 2 |

| Path | Correct answers | Supported claims | Upstream calls | Input tokens | Input stops | Median seconds | Total | Per pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| API | 10/12 | 31/36 | 30 | 166,772 | 1 | 5.0 | $0.2604 | $0.0289 |
| MCP | 11/12 | 30/36 | 40 | 248,336 | 1 | 7.4 | $0.3076 | $0.0439 |

Correct answers include jobs with the right values and decision even when a citation failed. Median time covers the agent loop. Costs include failures and unresolved service reservations at the study rates. Per pass divides the entire path cost by its pass count.

## What the agent could see

The host exposed `web_search_exa`, `web_search_advanced_exa` and `web_fetch_exa` on the MCP path. All 36 target passages reached the MCP text and 34 reached a later model input. The API agent also received 34. The domain restriction reached the service on all six required MCP searches and all six required API searches. One MCP search elsewhere returned HTTP 400. Its $0.007 reservation is included.

In the third survey run, the agent gave the right null value for October. The full quotation attached to the requested December HTML page occurred in a PDF result. Part of it also occurred in a later release. We could not bind that quotation to the returned sections of the cited HTML document. The same reply showed multiple URLs. A correct number and a relevant sentence in one tool call still left a source verification problem.

```sh
npm run services:replay -- --explain sv-audits-r3/exa-gap-mcp
npm run services:replay -- --explain sv-audits-r3/exa-gap-api
```

The other two MCP survey failures differed. The first cited nonpublication of a release where the question required noncollection of survey data. The second submitted a November quotation that could not be matched to a delivered passage. The clean check again passed on the API alone for this question. Both paths passed the separate Node.js check.

## What to test

Test a quotation action that returns an exact passage together with its own canonical URL, release date and document type. Mix the requested HTML, a PDF and a later release in a single controlled reply. Hold the text and ordering fixed. Count correct source bindings, extra calls and input cost. A previous test of [inline passage IDs](../passages.md) found that selection itself can still fail.

The single-turn diagnostic recovered one API SQLite job. The MCP agent returned all three supported dates and still included an ineligible version. The resulting comparison is 10 API passes and 7 MCP passes. No new searches were permitted in that diagnostic.

[Study report](../services.md) · [Individual runs](../services.csv) · [Paired tables](../services-tables.md) · [Versions and prices](../../docs/services-plan.md) · [Verify locally](../../docs/services-reproduction.md)
