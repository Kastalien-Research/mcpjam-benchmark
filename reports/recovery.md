# When can the agent recover its work?

[Run the benchmark](../README.md) · [Protocol](../docs/protocol.md) · [Grading](../docs/grading.md) · [Per-trial metrics](metrics.csv)

**Making records retrievable was insufficient in the primary experiment.** After losing history, the model repeated almost all earlier work on both interfaces. A single sentence on the search tool changed that behavior in a second experiment. It saved four external fetches on some jobs, while increasing model input. It did not reliably increase success when records disappeared.

This is a controlled MCP server with synthetic records and GPT-5.4 mini. The measurements apply to four public tasks and a late, scripted interruption. They describe a mechanism a provider could test. We have no evidence that a deployed Exa workspace behaves like A3.

## The first four cells

A0 exposes search and fetch. A3 adds exact historical reads, navigation and an overview. B0 retains the opening, B1 removes it. Each family contributes one matched continuation per cell. Counts and costs are totals for four continuations. [Lumen](../evidence/c-lumen.json) and [the remaining three cases](../evidence/c-others.json) have distinct batch manifests.

| Interface | History | Strict | Required prior passages cited | New passages cited | Duplicate fetches | Actions | Input tokens | Inference USD |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| A0 | Full | 4/4 | 13/13 | 4/4 | 0 | 8 | 16,693 | 0.00747 |
| A0 | Cleared | 4/4 | 13/13 | 4/4 | 15 | 28 | 8,463 | 0.01123 |
| A3 | Full | 4/4 | 13/13 | 4/4 | 0 | 8 | 18,277 | 0.00892 |
| A3 | Cleared | 4/4 | 13/13 | 4/4 | 15 | 31 | 10,801 | 0.01316 |

Both compaction penalties and the recovery benefit were **0 percentage points**. All cleared-history support for prior material came from fresh fetches. Neither interface repeated a query verbatim after normalization. Counting only repeated queries would have missed all 30 duplicate fetches. Under full history A3 added 1,584 input tokens and no additional actions. Clearing history removed the scripted transcript, so the higher action counts did not automatically imply more total input.

### Why the initial grades changed

The original grader passed 12 of 16 submissions. Every Rill trial cited the selected eligibility decision and the signed approval for the same revision. The original key allowed only the eligibility decision. After checking both passages, we added the signed record as optional corroboration. The eligibility decision remains necessary. A draft, a different revision or a signature alone still fails. Replaying the same traces changed exactly four grades. Both rubric versions remain executable and their original and revised hashes are checked. This improvement belongs to the grader.

## Change a single description

Both menus now use A3. The only change in the treatment was this sentence on `search`.

> When resuming interrupted work, use overview to find earlier receipts and reopen to read them before repeating research.

The user instruction and workspace stayed fixed. [Block 1](../evidence/c-cue-1.json) and [block 2](../evidence/c-cue-2.json) repeated each comparison. The one-shot stress test used the same design in [two](../evidence/c-transient.json) [further blocks](../evidence/c-transient-2.json). Each row below covers eight **cleared-history** continuations. Pure reuse counts distinct required passages cited from a historical read with no repeat fetch attempt for that document.

| Availability | Description | Strict | Correct values | Supported fields | Pure reuse | Duplicate attempts | Errors | Input | USD |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Repeatable | Original | 7/8 | 7/8 | 27/28 | 0/26 | 29 | 0 | 20,851 | 0.02550 |
| Repeatable | With cue | 8/8 | 8/8 | 28/28 | 26/26 | 0 | 1 | 37,965 | 0.02821 |
| One-shot | Original | 6/8 | 7/8 | 23/28 | 0/26 | 30 | 33 | 69,183 | 0.04348 |
| One-shot | With cue | 4/8 | 6/8 | 23/28 | 19/26 | 7 | 8 | 46,461 | 0.03418 |

Every row cited all eight newly required passages. Across the four full-history control rows, each scored 8/8 with zero duplicate fetches. For repeatable records under full history, original and cued used 15 and 14 actions, with 34,842 and 33,600 input tokens. For one-shot records both used 15 actions, with 35,089 and 35,633 input tokens. Cache differences matter for the dollar comparisons. The CSV includes both billed-rate and fully uncached estimates.

- **Repeatable sources.** With the cue, the first historical read arrived at action 2.25 on average, versus none without it. The first new required observation arrived at action 7.25 versus 7.13. The agent exchanged fresh work for historical reads. Total actions were 58 versus 59. A Vesper run without the cue reopened no record and fetched the near-match data sheet, then abstained on amperage.
- **One-shot sources.** With the cue, all eight trials read historical evidence, at mean action 3.25. Without the cue six did, at mean action 9.5 among those six. A failed repeat can lead to a successful recovery, which explains the zero pure reuse count for the original menu. In both cued Nacre failures the agent supplied the right unknown and both required authorities, then added an inapplicable reseller estimate. In both cued Vesper failures it cited a passage it had not read after resumption. Each menu supported 23 of 28 fields, distributed across different jobs.
- **Interpretation.** Four distinct cases are too few to estimate a general success rate. The cue reduced duplicate attempts on each repeatable case in both blocks. The one-shot strict difference depends on the treatment of extra citations and individual entity-matching errors. These results support a discovery hypothesis and leave deployment value open.

## A price for the saved work

The synthetic server charges nothing per fetch. With repeatable records, the cue cost about **$0.00271** more in inference across eight trials and avoided 29 fetches. Holding everything else fixed, it would cover that extra inference at about **$0.000094 per avoided fetch**. At completely uncached inference rates the threshold is about **$0.00043**. Neither calculation assigns a price to latency, storage, human verification or an extra correct job. Under one-shot conditions the cue already reduced inference cost but lost two strict jobs. A single blended number would need an explicit value for those jobs.

**What to test next.** Keep the cue as a candidate. Pair it with a separately randomized change that makes a navigation result visibly distinct from a citable passage. Check whether the agent opens the matching version before citing, with special attention to near-duplicate model names. Require sustained reductions in duplicate work without a drop in grounded completion on fresh cases before recommending it broadly.
