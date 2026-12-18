# Web search through MCP · Eight research tasks

[PDF brief](brief.pdf) · [Interactive evidence](index.html) · [Adjust task weights](services-mix.html) · [All attempts](runs.csv) · [Batches](batches.csv) · [Reproduction](../../docs/terra-full.md)

**[Full report with all four servers](full-report.pdf)** · [Exa](exa.pdf) · [Firecrawl](firecrawl.pdf) · [Tavily](tavily.pdf) · [Perplexity](perplexity.pdf) · [What remains](#what-remains)

How often can the same agent make a correct, verifiable decision using a service’s MCP server compared with the service’s direct API?

GPT-6.1 Terra completed 128 live attempts in 64 pairs. Each of eight tasks ran on all four services twice. Both paths started fresh each time. The second round reversed their order.

- Original evidence rule — API **54/64**, MCP **59/64** (+7.8 percentage points for MCP).
- Expanded evidence rule — API **61/64**, MCP **64/64** (+4.7 percentage points for MCP).
- Correct values and decision before checking citations and search policy — 128/128. The expanded rule accepted 12 additional submissions on the same answers and citations.

A pass requires two valid structured submissions, three correct values supported by the specified sources at the time of submission, a correct decision and any required search restriction. A missing value needs affirmative evidence of noncollection. The follow-up stays hidden until the first answer is submitted.

## Each server against its own direct API

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [Exa](exa.md) | 16 | 14 | 0 | 0 | 2 | 14/16 | 14/16 | 16/16 | 16/16 | $1.1424 |
| [Firecrawl](firecrawl.md) | 16 | 13 | 0 | 2 | 1 | 13/16 | 15/16 | 16/16 | 16/16 | $3.2928 |
| [Tavily](tavily.md) | 16 | 11 | 1 | 4 | 0 | 12/16 | 15/16 | 13/16 | 16/16 | $1.3839 |
| [Perplexity](perplexity.md) | 16 | 15 | 0 | 0 | 1 | 15/16 | 15/16 | 16/16 | 16/16 | $0.7885 |
| All | 64 | 53 | 1 | 6 | 4 | 54/64 | 59/64 | 61/64 | 64/64 | $6.6076 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

API only and MCP only count pairs where just that path passed. The server reports list every miss and its evidence. Only compare paths within the same service. The four task families were deliberately selected and repeats share source pages.

## Cost of supported research

| Sample | Path | Requests | Input tokens | Inference | Service | Total | Per pass | Per expanded pass |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| [Exa](exa.md) | API | 38 | 489,639 | $0.4864 | $0.2280 | $0.7144 | $0.0510 | $0.0446 |
| [Exa](exa.md) | MCP | 38 | 286,092 | $0.2241 | $0.2040 | $0.4281 | $0.0306 | $0.0268 |
| [Firecrawl](firecrawl.md) | API | 46 | 1,328,673 | $1.2815 | $0.2350 | $1.5165 | $0.1167 | $0.0948 |
| [Firecrawl](firecrawl.md) | MCP | 48 | 1,768,434 | $1.5313 | $0.2450 | $1.7763 | $0.1184 | $0.1110 |
| [Tavily](tavily.md) | API | 50 | 368,877 | $0.3694 | $0.4240 | $0.7934 | $0.0661 | $0.0610 |
| [Tavily](tavily.md) | MCP | 51 | 241,508 | $0.1665 | $0.4240 | $0.5905 | $0.0394 | $0.0369 |
| [Perplexity](perplexity.md) | API | 37 | 310,617 | $0.3185 | $0.1680 | $0.4865 | $0.0324 | $0.0304 |
| [Perplexity](perplexity.md) | MCP | 42 | 221,663 | $0.1580 | $0.1440 | $0.3020 | $0.0201 | $0.0189 |
| All | API | 171 | 2,497,806 | $2.4558 | $1.0550 | $3.5108 | $0.0650 | $0.0576 |
| All | MCP | 179 | 2,517,697 | $2.0798 | $1.0170 | $3.0968 | $0.0525 | $0.0484 |

Per pass divides the entire path’s cost, including unsuccessful attempts, by its fully supported completions. Expanded uses the same spend with the alternate evidence check. Input counts include repeated context. These are reference costs, not account invoices.

Across all attempts the runner priced 350 service requests, including 168 estimated charges. The gateway blocked 0 requests. There were 0 API and 0 MCP tool errors. It delivered 61 tool messages over the previous 12 KiB threshold. Peak input to one generation was 201,409 tokens. See [resource and price assumptions](../../docs/terra.md#limits-and-money).

## What can we attribute to the interface?

All three misses under the expanded rule were [Tavily API citations](tavily.md#review-of-every-miss). A Python.org URL used HTTP. A Node.js URL omitted the /en/ segment. A BLS archive URL included the query string `?cpi_press.t1.htm=`. Each selected passage contained the correct information. Both frozen rules rejected these source addresses. We retained all three misses.

Before retrieval, only the tool definitions differed within each of the [64 opening request pairs](openings.csv). The change in input tokens for MCP relative to direct API was Exa 846, Firecrawl 2,261, Tavily 470, Perplexity 1,053. These differences apply to the enabled tools and this host’s direct API descriptions.

For the 179 MCP calls with successful service responses, we also rendered those same responses for the direct client. We checked each required fact once by its deadline using the expanded rule, independently of what the agent cited. The underlying records contained 192/192 required facts. The direct rendering exposed 192 and the MCP rendering exposed 192. Of the individual facts, 0 appeared only in the direct view and 0 only in MCP.

This check isolates delivery for the replies obtained through MCP. Live agents can choose different queries, retrieve different records or select different citations. A live disagreement alone cannot identify a server defect. Availability of these particular facts says nothing about other fields a later task might require.

## All eight research tasks

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| SQLite 3.43 | 8 | 7 | 0 | 1 | 0 | 7/8 | 8/8 | 8/8 | 8/8 | $0.4783 |
| SQLite 3.49 | 8 | 7 | 1 | 0 | 0 | 8/8 | 7/8 | 8/8 | 8/8 | $0.4558 |
| Node.js 22 | 8 | 6 | 0 | 1 | 1 | 6/8 | 7/8 | 8/8 | 8/8 | $0.6560 |
| Node.js 24 | 8 | 6 | 0 | 2 | 0 | 6/8 | 8/8 | 7/8 | 8/8 | $0.5854 |
| Python 3.9 | 8 | 7 | 0 | 1 | 0 | 7/8 | 8/8 | 7/8 | 8/8 | $0.3943 |
| Python 3.12 | 8 | 8 | 0 | 0 | 0 | 8/8 | 8/8 | 8/8 | 8/8 | $0.5491 |
| BLS employment | 8 | 5 | 0 | 0 | 3 | 5/8 | 5/8 | 8/8 | 8/8 | $1.4308 |
| BLS prices | 8 | 7 | 0 | 1 | 0 | 7/8 | 8/8 | 7/8 | 8/8 | $2.0580 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

## Sensitivity to task selection

Each row drops one family and retains both rounds on the other three. Differences are percentage points. Repetitions on the same pages are correlated.

| Omitted family | Pairs left | API | MCP | MCP minus API (pp) | Expanded (pp) |
|---|---:|---:|---:|---:|---:|
| SQLite | 48 | 39 | 44 | +10.4 | +6.3 |
| Node.js | 48 | 42 | 44 | +4.2 | +4.2 |
| Python | 48 | 39 | 43 | +8.3 | +4.2 |
| BLS | 48 | 42 | 46 | +8.3 | +4.2 |

## Order and collection history

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Round 1 | 32 | 26 | 1 | 3 | 2 | 27/32 | 29/32 | 31/32 | 32/32 | $3.2100 |
| Reversed order | 32 | 27 | 0 | 3 | 2 | 27/32 | 30/32 | 30/32 | 32/32 | $3.3976 |
| API first | 32 | 26 | 0 | 4 | 2 | 26/32 | 30/32 | 29/32 | 32/32 | $3.3334 |
| MCP first | 32 | 27 | 1 | 2 | 2 | 28/32 | 29/32 | 32/32 | 32/32 | $3.2742 |
| First four tasks | 32 | 26 | 1 | 1 | 4 | 27/32 | 27/32 | 32/32 | 32/32 | $3.0917 |
| Remaining four tasks | 32 | 27 | 0 | 5 | 0 | 27/32 | 32/32 | 29/32 | 32/32 | $3.5159 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

The [first four tasks](../../evidence/terra/index.json) cost $3.0917 across both rounds. The [other four](../../evidence/terra-full/index.json) cost $3.5159. Total live cost was **$6.6076**. The frozen transport check, other diagnostics and prior model runs are excluded. The [schedule](../../docs/terra-full-plan.md) describes the collection order.

The [expanded evidence rule](../../docs/terra-review.md) was calibrated on the first 16 pairs and frozen before the first four tasks were repeated. It was already fixed for all 32 pairs on the remaining four tasks. The original rule remains primary. Neither score estimates a general provider ranking.

## What remains

The eight-task comparison is complete. Its results apply to this host, model and workload. The following work would support broader claims about search MCP servers.

### Validate the citation rules

All 128 answers contained the correct values and decision. The three misses under the expanded rule came from Tavily API source addresses. Review the HTTP, language-path and query-string variants against the authoritative pages. Test any revised rule on unseen valid and misleading citations. Keep the original grades available.

### Test harder research decisions

Both renderings preserved all 192 required facts in the same-response check. Add independent tasks with conflicting sources, revisions, missing evidence and follow-ups that require interpretation. Include cases where the correct action is to withhold a conclusion.

### Separate interface effects from retrieval choices

Repeat the comparison with another model snapshot and fixed service replies. Check whether the same omitted field changes the decision. Test recovery after interruption on deployed servers before generalizing from the controlled recovery study.

### Calibrate the value of a result

Use blinded pairwise choices to estimate the relative costs of unsupported claims, false inclusions, missed results and human rechecking. Validate the weights on held-out cases before publishing a composite score.

### Verify independent reproduction

Have a maintainer replay the evidence and repeat a small live sample with independent credentials. Compare the charges with the reference estimates and check that the report identifies a change the maintainer could test.

### Server reports and next checks

- [Exa](exa.pdf) · Check whether long tables retain the association between rows and column headers.
- [Firecrawl](firecrawl.pdf) · Compare full-page and section reads for the same evidence and input cost.
- [Tavily](tavily.pdf) · Test adjacent release headings and source URL variants against misleading matches.
- [Perplexity](perplexity.pdf) · Check that embedded and canonical archives preserve the correct reporting month.
