# Does the Firecrawl gap survive measured admission?

This is the prospective plan for the next experiment. Read the [previous report](../reports/services.md) and [prior protocol](services-plan.md) for the motivation. The original four questions gave Firecrawl 6 API passes and 1 MCP pass in 12 pairs. Giving each stopped job just its next model turn yielded 6 and 4. The five premature MCP stops included two opening responses that already violated the schema.

## What we will compare

The primary outcome is a pair of first-submission, fully supported answers with the correct decision and binding procedure. Report paired counts, claims and resources separately within each provider. The primary contrast is MCP passes minus API passes on **fresh questions**. Firecrawl is the focal service. The same questions on Exa, Tavily and Perplexity check whether the runner effect extends beyond it. Under the previous rule we expect more premature stops on MCP. We make no directional prediction for the remaining gap.

Preserve the locked packages, GPT-5.4 mini snapshot, tool schemas, API guides, two-stage contract, authorized paths, price assumptions, 12,288-byte displays, JS access, time and operation limits. Each job has 64,000 cumulative input tokens including cached tokens, 12,000 generated tokens, 4,096 per generation, 24 model turns, 24 actions, 8 underlying requests, and 180 seconds of agent time. Every Node.js task still requires a successful native domain-restricted opening search. The API agent has programmable HTTP inside its workspace. The MCP agent has native server tools and its own workspace with untruncated result strings.

### Two independent corrections

1. Keep the old conservative byte forecast as a fast check. Before any input denial, count the **actual next request** with the provider, including instructions, full history, tools and reasoning setting. Record its hashes, old forecast, count, prior usage and time. If it fits, execute it normally and require its usage receipt to agree exactly. Repeat as needed. Stop when the measured request exceeds the remaining budget. Treat an unavailable or inconsistent count as an infrastructure failure. Count latency consumes wall time. Keep a separate, unresolved allowance at the forecast input price as in the original count diagnostic. A measurement cannot grant extra tokens, tools, time or retrieval budget.
2. Preserve the previous normalization. If Markdown context prevents a match, also accept a literal contiguous copy from a single authorized service field, with the same URL and excerpt in the server text when relevant and in a successful display before that submission. JSON escaping is allowed in transport. No new credit for near matches, incorrect authorities, extra keys or incorrect decisions. Record the fallback on the witness. Apply this change retrospectively to the earlier private recordings as a separately labeled audit. Keep the frozen grades intact.

For each new assignment report the outcome under both corrections and under each combination of old and new rules. The first threatened request would have ended that exact history under the original host. It would therefore have failed strict completion. The new rule is invisible to the agent up to that point. Remove only literal fallback witnesses to reconstruct the previous grader. Distinguish jobs touched, requests counted, requests refused, and strict completions made possible. The paired replay isolates mechanical policy effects on these histories. A difference between separate live runs also includes sampling and web drift.

## Schedule and gates

Use the [fixed schedule](../src/services/schedule.ts) with seed `measured-1`. Pair each API job with its MCP job immediately. Shuffle provider order within a block and reverse which path goes first in round two. Retain every completed assignment regardless of result. No completed-answer retries, additional hints, model changes or post hoc changes to question weights.

| Stage | Scope | Pairs | Use |
|---|---|---:|---|
| Pilot | Firecrawl on the original Node.js and survey tasks | 2 | Excluded, verify instrumentation |
| Control | Firecrawl on all four old questions in three blocks | 12 | Same questions as before, reported separately |
| Fresh | Eight questions on four services in two opposite-order blocks | 64 | Primary, 16 pairs per service |

Run the first control after the pilot, the second between fresh rounds and the third last. Inspect the pilot, first control and fresh round before expanding. Check for mismatched counts, schema drift, local policy errors, missing source evidence, spending and recording failures. Pause on apparatus faults, retain any affected records separately, and document the correction before proceeding. Valid missing evidence, timeouts of the agent budget and wrong decisions are losses. Infrastructure interruptions are logged and charged under the original resume rules. Keep a contiguous prefix if a hard limit prevents the remaining blocks. No selective follow-up based on results.

The shared ledger starts at $11.4403373 spent or reserved. Preserve the $25 cumulative and $5 batch ceilings. The original job ceilings are unchanged. Each batch includes $0.15 per job pooled as headroom for the count endpoint and interruptions, in addition to agent ceilings. Maximum block reservations are $1.328 for the pilot, $2.656 per control and $2.624 per fresh block. Only launch when the entire next block fits. Distinguish metered workload from the full development ledger including count allowances.

## Source checks and limitations

We verified the 24 required anchors against the 18 public pages below before sampling. [Questions and field rules](../src/passages/fresh.ts) are fixed in code. Independently recompute all eight decisions from their dates and values. The BLS questions concern different series but share a missing month. The Python tasks follow a branch to an earlier installer instead of to a later repair. The fresh SQLite instructions name the published path because draft URLs were rejected in the earlier comparison.

| Task | Official pages | Decision rule |
|---|---|---|
| node22 | [22.9.0](https://nodejs.org/en/blog/release/v22.9.0), [22.12.0](https://nodejs.org/en/blog/release/v22.12.0) | First LTS of the two |
| node24 | [24.9.0](https://nodejs.org/en/blog/release/v24.9.0), [24.11.0](https://nodejs.org/en/blog/release/v24.11.0) | First LTS of the two |
| python39 | [3.9.14](https://www.python.org/downloads/release/python-3914/), [3.9.13](https://www.python.org/downloads/release/python-3913/) | Days since the last full installer release |
| python312 | [3.12.12](https://www.python.org/downloads/release/python-31212/), [3.12.10](https://www.python.org/downloads/release/python-31210/) | Days since the last full installer release |
| sqlite43 | [3.43.0](https://www.sqlite.org/releaselog/3_43_0.html), [3.43.1](https://www.sqlite.org/releaselog/3_43_1.html), [3.43.2](https://www.sqlite.org/releaselog/3_43_2.html) | Versions through September 11, 2023, inclusive |
| sqlite49 | [3.49.0](https://www.sqlite.org/releaselog/3_49_0.html), [3.49.1](https://www.sqlite.org/releaselog/3_49_1.html), [3.49.2](https://www.sqlite.org/releaselog/3_49_2.html) | Versions through February 17, 2025, inclusive |
| employment | [August](https://www.bls.gov/news.release/archives/empsit_09052025.htm), [December](https://www.bls.gov/news.release/archives/empsit_01092026.htm) | Unemployment rate change, including evidence for the missing month |
| prices | [September](https://www.bls.gov/news.release/archives/cpi_10242025.htm), [November](https://www.bls.gov/news.release/archives/cpi_12182025.htm) | Change in annual CPI-U inflation, including evidence for the missing month |

Treat the eight fresh questions and four families as the limits of task diversity. Repeats measure consistency. Show the direction and range of changes when omitting each family in turn. Interpret failures by layer, including receipt of actual evidence by the model. Avoid ranking providers or estimating general web research success from this purposive sample.
