# What can a search agent still do after the question changes?

**MCPJam · Web search · 18 December 2026 · GPT-6.1 Terra**

[Printable brief](brief.pdf) · [Open the offline report](index.html) · [Methods and reproduction](../../docs/comparison.md) · [Plan](../../docs/comparison-plan.md) · [Evidence](../../evidence/comparison/)

**All 16 live attempts reached the same supported decision. A later question about saved results exposed a difference.** When Terra had to route results using their original scores, the direct view supported seven of seven handoffs. Tavily's MCP view supported none. Giving the agent a way to reopen the original restored all seven. This was a targeted follow-up on actual stored results, separate from the live task.

| Server report | What the maintainer can act on |
|---|---|
| [Exa](exa.md) | Tool selection changes what can be audited. Explain when to choose advanced search in the basic tool description. Expose the request ID in a small structured field on both paths. |
| [Firecrawl](firecrawl.md) | All search IDs survived, including empty replies. Keep the ID on empty results. Test a shorter tool menu. It added 2,261 opening tokens in every pair, while the host removed duplicate content from replies. |
| [Tavily](tavily.md) | Missing scores blocked review. Return each score beside its result and the service ID once per observation. If returning all fields is expensive, support reading the original by an authorized receipt with a documented lifetime. |
| [Perplexity](perplexity.md) | A support request needs a service identifier. Expose the service request ID alongside results. Offer explicit start and end dates when supported, with their accepted formats and boundary semantics. |

## 1 · A decision the original search did not anticipate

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

## 2 · Locate omissions before attributing a failure

Across 60 actual searches in the earlier Terra study, 176/176 result URLs reached the agent at their original positions. The direct rendering preserved all service IDs. 12 survived the native packages and 12 reached the MCP agent. Tavily contributed all 66 score observations. None survived its native search reply.

| Search route | Domain | Date range | IDs delivered | URLs delivered | ID task, direct | ID task, MCP | With original |
|---|---|---|---:|---:|---:|---:|---:|
| Exa basic | absent | absent | 0/12 | 24/24 | 2/2 | 0/2 | 2/2 |
| Exa advanced | sent | sent | 4/4 | 20/20 | 2/2 | 2/2 | 2/2 |
| Firecrawl | sent | sent | 8/8 | 30/30 | 2/2 | 2/2 | 2/2 |
| Tavily | sent | sent | 0/19 | 66/66 | 2/2 | 0/2 | 2/2 |
| Perplexity | sent | absent | 0/17 | 36/36 | 2/2 | 0/2 | 2/2 |

Three distinct checks share this table. Domain and date controls were captured at the outgoing request boundary against a **local fixture**. Direct requests forwarded all tested values. The next two columns use **recorded real responses**. The final columns use **synthetic two-hit responses** sent through the pinned packages, with the order reversed for a second run. Each path saw the same underlying result within its comparison. “With original” adds an experimental tool.

All 30 controlled trials passed both URL checks. Search ID recovery was Direct rendering 10/10, Native MCP 4/10, MCP + original 10/10. It abstained on all six missing IDs and used the extra route six times. In the two synthetic Tavily triage tasks, the direct and enhanced paths each passed twice, while the native path passed neither. [Support trials](audit.csv) · [Request controls](../../evidence/comparison/controls.json)

## 3 · Price a verified outcome under live conditions

We asked Terra to screen three SQLite releases against a July 10, 2025 cutoff. Only after it submitted dates and a choice did it learn about the inventory. It had to match three partial identifiers to official pages, reject a source ID and a late build, and select artifact A from 3.50.2. A complete job requires all six cited claims, all dispositions and both decisions. The evidence rules stayed fixed.

**8 matched pairs** · 8 both passed · 0 API only · 0 MCP only · 0 neither. Across 62 service operations the host blocked 0 calls and recorded 0 failures. All 96 submitted claims had matching evidence.

| Service | API / job | MCP / job | Δ first | Δ reversed | Reused, API → MCP | Later calls, API → MCP |
|---|---:|---:|---:|---:|---:|---:|
| [Exa](exa.md) | $0.05535 | $0.02812 | −$0.02386 | −$0.03059 | 3/6 → 0/6 | 1 → 2 |
| [Firecrawl](firecrawl.md) | $0.03815 | $0.04600 | +$0.00561 | +$0.01010 | 6/6 → 6/6 | 0 → 0 |
| [Tavily](tavily.md) | $0.04731 | $0.08137 | +$0.06994 | −$0.00180 | 6/6 → 1/6 | 0 → 5 |
| [Perplexity](perplexity.md) | $0.03579 | $0.03062 | −$0.01481 | +$0.00447 | 6/6 → 6/6 | 0 → 0 |

Δ is MCP cost less API cost. Each service ran the same case twice, once per order. Reuse counts earlier references cited in the follow-up. The agent chose its own queries. These are end-to-end costs including service fees and inference. 30 service operations used estimates. The net difference across eight pairs was +$0.01905. Omitting just the first Tavily pair changes it to −$0.05089. We keep that pair. A pooled winner would depend on a single run and an arbitrary workload mix. [All live attempts](inventory.csv) · [All 96 citations](claims.csv)

### Before the first search

We reconstructed both opening model requests in all 32 validation pairs and eight inventory pairs. The hashes matched the published records. Removing just the tool lists made each pair identical. **Each service had the same first-turn input difference on all ten of its pairs.** The difference includes this host's API guide and sandbox descriptions alongside the installed tool definitions. Cache reads and writes change the price of those tokens.

| Service | Pairs | Extra opening tokens on MCP | Inventory model turns, API → MCP | Same responses, direct bytes → MCP bytes |
|---|---:|---:|---:|---:|
| Exa | 10 | 846 | 7 → 10 | 48,202 → 45,736 |
| Firecrawl | 10 | 2,261 | 6 → 8 | 51,800 → 51,821 |
| Tavily | 10 | 470 | 6 → 12 | 81,900 → 79,639 |
| Perplexity | 10 | 1,053 | 6 → 7 | 37,320 → 37,699 |

Only the first two numeric columns combine opening requests from the two studies. The last column renders the same 35 inventory responses both ways. Firecrawl's original service bodies totaled 48,648 bytes and its native replies 100,390. After the host collapsed equivalent text and structured content, the two model views differed by just 21 bytes in aggregate. The opening menu and extra generations help explain where to investigate the live token difference. [Opening requests](openings.csv) · [Delivery sizes](deliveries.csv)

## 4 · What is recoverable after an interruption?

Four controlled workspaces preserve the objective and prior work. Every continuation still needs one new record. The richer MCP design adds history, overview and reopening. These are benchmark-owned designs. No provider receives a recovery score.

| Source | History | Tools | Complete | Searches | Duplicate fetches | Reopens | Failed calls | Prior cited | New cited | Inference |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Repeatable | Full | Search + fetch | 4/4 | 3 | 0 | 0 | 0 | 13/13 | 4 | $0.011334 |
| Repeatable | Full | Add recovery | 4/4 | 2 | 0 | 0 | 0 | 13/13 | 4 | $0.011756 |
| Repeatable | Cleared | Search + fetch | 4/4 | 13 | 15 | 0 | 0 | 13/13 | 4 | $0.017422 |
| Repeatable | Cleared | Add recovery | 4/4 | 0 | 0 | 16 | 0 | 13/13 | 4 | $0.019004 |
| One-shot | Full | Search + fetch | 4/4 | 4 | 0 | 0 | 0 | 13/13 | 4 | $0.011506 |
| One-shot | Full | Add recovery | 4/4 | 1 | 0 | 0 | 0 | 13/13 | 4 | $0.011963 |
| One-shot | Cleared | Search + fetch | 0/4 | 18 | 13 | 0 | 13 | 0/13 | 1 | $0.018699 |
| One-shot | Cleared | Add recovery | 4/4 | 1 | 0 | 17 | 0 | 13/13 | 4 | $0.020153 |

With repeatable sources and cleared history, recovery avoided 15 duplicate fetches at $0.00158225 extra inference for four jobs. It breaks even at **$0.00010548 per avoided fetch** if storage and reopening are free and avoided searches have no value. With one-shot sources, clearing history cost the basic design four completions and the richer design none. The difference in penalties is 100 percentage points on four constructed cases. [Individual continuations](recovery.csv)

## 5 · Reconcile the earlier studies

The [32-pair pilot](../terra/README.md) passed 27/32 and 27/32 with the original checker. It had 26 joint passes, 1 API-only, 1 MCP-only and 4 joint misses. The [expanded evidence rule](../../docs/terra-review.md) passed 32/32 and 32/32. Both the pilot and the new inventory case reached a completion ceiling under their respective final checks.

For eight earlier questions, we rendered the same 200 successful calls from 64 recorded MCP sessions through both current views. Of 192 target fields, 184 were recognizable upstream. All of those survived both views. Two Firecrawl histories lacked final submissions. This measures available evidence only. No earlier agent scores are imported or reconstructed.

| Saved task | Sessions | Calls | Target fields | Upstream | Direct view | MCP view |
|---|---:|---:|---:|---:|---:|---:|
| SQLite 3.49 | 8 | 25 | 24 | 24 | 24 | 24 |
| SQLite 3.43 | 8 | 25 | 24 | 23 | 23 | 23 |
| Node.js 22 | 8 | 28 | 24 | 24 | 24 | 24 |
| Node.js 24 | 8 | 25 | 24 | 22 | 22 | 22 |
| Python 3.12 | 8 | 31 | 24 | 20 | 20 | 20 |
| Python 3.9 | 8 | 26 | 24 | 23 | 23 | 23 |
| BLS employment | 8 | 22 | 24 | 24 | 24 | 24 |
| BLS prices | 8 | 18 | 24 | 24 | 24 | 24 |

[Historical replay](history.csv) · [Archived methods](../../CALIBRATION.md)

## Scope and reproduction

This extension ran **99 new Terra sessions** at **$1.038231** in reference charges. Live work accounted for $0.725423 and fixed-response, queue and recovery work for $0.312808. The earlier pilot and historical studies are excluded. No charge is assigned to local fixture retrievals or human review. These are recorded estimates, not invoices.

The sample is small and purposive. Versions, enabled tools and the host matter. A new search, different tool selection or a different customer workload can change the outcome. The next validation should measure how often real handoffs require these fields, what unresolved work costs and whether a minimal structured return performs as well as the full original.

From a clean install run `npm run comparison:check` to regrade the compact packets and check the generated figures. The [guide](../../docs/comparison.md) explains what requires the original private captures. [Batch ledger](batches.csv) · [Machine-readable results](results.json)

Evidence fingerprint f9263191ddbc63a52f31ac5574c7022ee3d49ae42d3ce2ff6e7c07616033307e
