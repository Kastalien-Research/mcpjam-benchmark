# Passage experiment · tables

Rebuild with `node src/passages/replay.ts --tables`. See the [interpretation](passages.md), [methods](../docs/passages-plan.md), [column definitions](../docs/passages-reproduction.md) and [assignment CSV](passages.csv).

Read changes from left to right. Gain and loss refer to complete, grounded jobs. The differences in percentage points (pp) and USD per attempted job are second minus first. Omission ranges describe sensitivity to dropping every repeat of one task or source family at a time. A repeat flip is a change in strict outcome among pairs of rounds for the same task, path and format.

Totals include failed jobs and count the maximum reserved cost for client rejections with no price. The settled column excludes these holds. Batch interruptions and preflight are separate. Answer tokens are tokens on submission turns. Other output includes tool requests. Cache off reprices observed inputs without discounts. USD/pass divides spending across all attempts by strict passes. No ratio is reported with zero passes. B means UTF-8 bytes. Added markers recur in the history counted under carried bytes. Wall times sum sequential jobs.

Field counts are diagnostics. Supplied pairs can be bound to genuine text and still fail the specified authority or passage check. The six defect columns from bad shape through unverified copy assign one reason per faulty citation. Mixed formats and copies where the correct ID was offered are separate checks. A correct answer with insufficient evidence can fail strict grading.

## Primary comparison

gpt-5.4-mini-2026-03-17 · 8 tasks · 144 assignments · $3.428266 settled + $0.021000 held on unpriced requests.

| Arm | Strict | All values + decision | Values only | Decision only | Wrong decision given right values | Right result with weak support | Exhausted | Repeat flips |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 12/24 | 19 | 24 | 19 | 5 | 6 | 0 | 8/24 |
| api marked | 16/24 | 19 | 21 | 20 | 2 | 3 | 1 | 6/24 |
| api point | 11/24 | 15 | 21 | 17 | 6 | 3 | 1 | 8/24 |
| mcp plain | 12/24 | 17 | 21 | 18 | 4 | 4 | 2 | 10/24 |
| mcp marked | 11/24 | 17 | 18 | 17 | 1 | 6 | 5 | 8/24 |
| mcp point | 9/24 | 13 | 18 | 15 | 5 | 3 | 2 | 10/24 |

### Matched outcomes

| Fixed | Change | Both | Gain | Loss | Neither | Δ pp | Omit task | Omit family | Δ USD/job | Omit task, USD | Omit family, USD |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api | plain → point | 7 | 4 | 5 | 8 | -4.2 | -19.0 … 0.0 | -22.2 … 0.0 | -0.000568 | -0.001599 … +0.000782 | -0.001649 … +0.000648 |
| api | plain → marked | 10 | 6 | 2 | 6 | +16.7 | +9.5 … +23.8 | +9.5 … +23.8 | +0.001700 | +0.000926 … +0.002529 | +0.000926 … +0.002707 |
| api | marked → point | 9 | 2 | 7 | 6 | -20.8 | -33.3 … -9.5 | -38.9 … -9.5 | -0.002268 | -0.003440 … -0.001239 | -0.002948 … -0.001239 |
| mcp | plain → point | 5 | 4 | 7 | 8 | -12.5 | -19.0 … -4.8 | -19.0 … -4.8 | +0.000492 | -0.000845 … +0.001865 | -0.000684 … +0.001889 |
| mcp | plain → marked | 7 | 4 | 5 | 8 | -4.2 | -9.5 … 0.0 | -9.5 … +5.6 | +0.002102 | +0.001041 … +0.002848 | +0.000546 … +0.002848 |
| mcp | marked → point | 5 | 4 | 6 | 9 | -8.3 | -19.0 … 0.0 | -22.2 … 0.0 | -0.001610 | -0.002295 … -0.000739 | -0.002295 … -0.000688 |
| plain | api → mcp | 9 | 3 | 3 | 9 | 0.0 | -4.8 … +4.8 | -5.6 … +4.8 | -0.001339 | -0.002095 … -0.000292 | -0.002791 … +0.000040 |
| marked | api → mcp | 9 | 2 | 7 | 6 | -20.8 | -28.6 … -14.3 | -28.6 … -14.3 | -0.000937 | -0.001903 … -0.000248 | -0.002121 … -0.000248 |
| point | api → mcp | 6 | 3 | 5 | 10 | -8.3 | -14.3 … -4.8 | -14.3 … 0.0 | -0.000279 | -0.001165 … +0.000233 | -0.001291 … +0.000746 |

### Task outcomes

Each mark is a complete job in round order. The paired comparison here is plain → point.

| Task | Path | Plain | Marked | Point | Both | Gain | Loss | Neither | Δ USD/job |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ballot | api | × × × | ✓ × × | × × × | 0 | 0 | 0 | 3 | -0.002349 |
| ballot | mcp | × × × | × × × | ✓ × × | 0 | 1 | 0 | 2 | +0.004207 |
| gap | api | × ✓ ✓ | ✓ ✓ ✓ | × ✓ ✓ | 2 | 0 | 0 | 1 | +0.006649 |
| gap | mcp | ✓ × ✓ | ✓ ✓ ✓ | × ✓ × | 0 | 1 | 2 | 0 | +0.001723 |
| registry | api | ✓ × × | ✓ ✓ ✓ | × × × | 0 | 0 | 1 | 2 | +0.001061 |
| registry | mcp | ✓ × ✓ | × ✓ × | × × × | 0 | 0 | 2 | 1 | +0.000068 |
| repair | api | × ✓ ✓ | ✓ ✓ × | ✓ ✓ × | 1 | 1 | 1 | 0 | +0.001590 |
| repair | mcp | × ✓ ✓ | × × ✓ | × × ✓ | 1 | 0 | 1 | 1 | +0.009852 |
| revision | api | ✓ ✓ ✓ | ✓ ✓ ✓ | × ✓ ✓ | 2 | 0 | 1 | 0 | -0.001300 |
| revision | mcp | ✓ ✓ ✓ | ✓ × ✓ | ✓ ✓ ✓ | 3 | 0 | 0 | 0 | -0.009118 |
| runtime | api | ✓ ✓ ✓ | ✓ ✓ ✓ | ✓ × ✓ | 2 | 0 | 1 | 0 | -0.000647 |
| runtime | mcp | × ✓ ✓ | ✓ ✓ ✓ | ✓ × × | 0 | 1 | 2 | 0 | -0.003725 |
| twins | api | × × × | × × ✓ | ✓ ✓ ✓ | 0 | 3 | 0 | 0 | -0.010021 |
| twins | mcp | × × ✓ | × × × | × ✓ ✓ | 1 | 1 | 0 | 1 | -0.001813 |
| vintage | api | ✓ × × | × × × | × × × | 0 | 0 | 1 | 2 | +0.000473 |
| vintage | mcp | × × × | × × ✓ | × × × | 0 | 0 | 0 | 3 | +0.002742 |

### Evidence

| Arm | Fields | Correct | Acquired | Via path | Visible | With ID | Supported | Correct but unsupported | Shown but unsupported | ID attempts | Resolved | Grounded IDs | Copies | Grounded copies |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 72 | 72 | 70 | 70 | 70 | 0 | 61 | 11 | 9 | 0 | 0 | 0 | 72 | 61 |
| api marked | 72 | 67 | 72 | 72 | 72 | 72 | 60 | 7 | 12 | 0 | 0 | 0 | 67 | 60 |
| api point | 72 | 67 | 72 | 72 | 72 | 72 | 62 | 5 | 10 | 67 | 67 | 62 | 0 | 0 |
| mcp plain | 72 | 65 | 72 | 72 | 72 | 0 | 59 | 6 | 13 | 0 | 0 | 0 | 65 | 59 |
| mcp marked | 72 | 61 | 71 | 71 | 71 | 70 | 48 | 13 | 23 | 0 | 0 | 0 | 61 | 48 |
| mcp point | 72 | 62 | 72 | 72 | 72 | 68 | 54 | 8 | 18 | 60 | 60 | 50 | 4 | 4 |

| Arm | Supplied | Bound | Unbound | Bound to wrong page | Bad shape or absent | Missing ID | Wrong page | Long | Wrong passage | Unverified copy | Mixed | Copies with ID offered |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 72 | 67 | 5 | 0 | 0 | 0 | 2 | 6 | 0 | 3 | 0 | 0 |
| api marked | 67 | 63 | 4 | 1 | 5 | 0 | 1 | 2 | 0 | 4 | 0 | 67 |
| api point | 67 | 67 | 0 | 1 | 5 | 0 | 1 | 0 | 4 | 0 | 0 | 0 |
| mcp plain | 65 | 64 | 1 | 1 | 7 | 0 | 1 | 4 | 1 | 0 | 0 | 0 |
| mcp marked | 61 | 51 | 10 | 1 | 11 | 0 | 2 | 6 | 0 | 5 | 0 | 59 |
| mcp point | 64 | 64 | 0 | 2 | 10 | 0 | 2 | 0 | 4 | 0 | 2 | 0 |

| Arm | Two submissions | Every anchor visible | Every anchor labeled | Right result, weak support despite visibility | All claims grounded | Bad decision with all claims grounded | Bound to wrong passage | Label in quote | Estimated charges |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 24 | 23 | 0 | 5 | 17 | 4 | 0 | 0 | 0 |
| api marked | 23 | 24 | 24 | 3 | 18 | 2 | 0 | 4 | 0 |
| api point | 23 | 24 | 24 | 3 | 17 | 5 | 4 | 0 | 0 |
| mcp plain | 22 | 24 | 0 | 4 | 17 | 4 | 0 | 0 | 0 |
| mcp marked | 19 | 23 | 22 | 5 | 12 | 1 | 0 | 8 | 0 |
| mcp point | 22 | 24 | 23 | 3 | 12 | 2 | 4 | 0 | 0 |

Format checks are independent, post hoc replays. One relaxes excess keys and quotation length. The other changes only the outer key of a single opening claim when its shape is unambiguous.

| Arm | Strict | Relax length and extra keys | Single opening recognized | Recognition grounded | Pass with single opening repair only |
| --- | --- | --- | --- | --- | --- |
| api plain | 12 | 16 | 0 | 0 | 12 |
| api marked | 16 | 17 | 1 | 1 | 17 |
| api point | 11 | 12 | 3 | 3 | 13 |
| mcp plain | 12 | 15 | 1 | 1 | 12 |
| mcp marked | 11 | 12 | 1 | 1 | 11 |
| mcp point | 9 | 10 | 3 | 3 | 10 |

| Arm | October jobs | Stated null | Proved null | Asserted a value | List jobs | Omitted members | Extra members |
| --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 3 | 3 | 3 | 0 | 3 | 0 | 0 |
| api marked | 3 | 3 | 3 | 0 | 3 | 0 | 0 |
| api point | 3 | 3 | 2 | 0 | 3 | 0 | 7 |
| mcp plain | 3 | 3 | 2 | 0 | 3 | 0 | 1 |
| mcp marked | 3 | 3 | 3 | 0 | 3 | 2 | 0 |
| mcp point | 3 | 3 | 2 | 0 | 3 | 0 | 3 |

### Execution

| Arm | Model calls | Actions | Exa calls | Tool errors | Input | Cached | Answers | Other out | All out | Model USD | Exa USD | Settled | Held | Total USD | Cache off | USD/pass |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 101 | 70 | 70 | 0 | 324121 | 155136 | 5366 | 4782 | 10148 | $0.184040 | $0.392000 | $0.576040 | $0.000000 | $0.576040 | $0.680757 | $0.048003 |
| api marked | 99 | 75 | 75 | 0 | 339347 | 158976 | 4947 | 5196 | 10143 | $0.192845 | $0.424000 | $0.616845 | $0.000000 | $0.616845 | $0.724154 | $0.038553 |
| api point | 95 | 70 | 69 | 0 | 380874 | 177152 | 1776 | 4964 | 6740 | $0.196408 | $0.366000 | $0.562408 | $0.000000 | $0.562408 | $0.681986 | $0.051128 |
| mcp plain | 115 | 86 | 83 | 4 | 415834 | 274560 | 4983 | 6207 | 11190 | $0.176903 | $0.367000 | $0.536902 | $0.007000 | $0.543902 | $0.729230 | $0.045325 |
| mcp marked | 107 | 90 | 87 | 3 | 446427 | 280320 | 4767 | 6733 | 11500 | $0.197354 | $0.397000 | $0.587354 | $0.007000 | $0.594354 | $0.783570 | $0.054032 |
| mcp point | 98 | 72 | 70 | 3 | 441750 | 253824 | 1975 | 5744 | 7719 | $0.194717 | $0.361000 | $0.548717 | $0.007000 | $0.555717 | $0.727048 | $0.061746 |

| Path | Change | Answer tokens | All output | All input | Exa calls | Model USD | Settled USD | With holds | Cache off |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api | plain → point | -66.9% | -33.6% | +17.5% | -1.4% | +6.7% | -2.4% | -2.4% | +0.2% |
| api | plain → marked | -7.8% | -0.0% | +4.7% | +7.1% | +4.8% | +7.1% | +7.1% | +6.4% |
| api | marked → point | -64.1% | -33.6% | +12.2% | -8.0% | +1.8% | -8.8% | -8.8% | -5.8% |
| mcp | plain → point | -60.4% | -31.0% | +6.2% | -15.7% | +10.1% | +2.2% | +2.2% | -0.3% |
| mcp | plain → marked | -4.3% | +2.8% | +7.4% | +4.8% | +11.6% | +9.4% | +9.3% | +7.5% |
| mcp | marked → point | -58.6% | -32.9% | -1.0% | -19.5% | -1.3% | -6.6% | -6.5% | -7.2% |

The following plain → point comparison restricts answer tokens to pairs in which both agents submitted both stages. This is a diagnostic selected after treatment. Passes and costs keep all assignments. The last column ranges over zero to the reserved price on each unpriced request independently.

| Path | Round | Plain pass | Point pass | Pairs with both submissions on both arms | Plain answers | Point answers | Δ answers | Δ USD/job with holds | Possible Δ USD/job |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api | 1 | 4/8 | 3/8 | 8 | 1727 | 598 | -65.4% | -0.002242 | -0.002242 … -0.002242 |
| api | 2 | 4/8 | 4/8 | 8 | 1870 | 608 | -67.5% | -0.000186 | -0.000186 … -0.000186 |
| api | 3 | 4/8 | 4/8 | 7 | 1465 | 550 | -62.5% | +0.000723 | +0.000723 … +0.000723 |
| api | All | 12/24 | 11/24 | 23 | 5062 | 1756 | -65.3% | -0.000568 | -0.000568 … -0.000568 |
| mcp | 1 | 3/8 | 3/8 | 6 | 1202 | 426 | -64.6% | +0.000732 | +0.000732 … +0.001607 |
| mcp | 2 | 3/8 | 3/8 | 8 | 1796 | 680 | -62.1% | -0.003149 | -0.004024 … -0.003149 |
| mcp | 3 | 6/8 | 3/8 | 7 | 1322 | 650 | -50.8% | +0.003893 | +0.003893 … +0.003893 |
| mcp | All | 12/24 | 9/24 | 21 | 4320 | 1756 | -59.4% | +0.000492 | +0.000201 … +0.000784 |

| Arm | Labels | Added B | Carried B | Index B | Shown B | Displaced B | Displaced views | Truncated views | Lost anchors | Input stops | Admit without markers | Index ms | Lookup ms | Start s | Loop s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 0 | 0 | 0 | 0 | 458645 | 0 | 0 | 14 | 0 | 0 | 0 | 0.00 | 1.44 | 0.17 | 138.16 |
| api marked | 2585 | 25850 | 47300 | 782019 | 488453 | 5810 | 13 | 13 | 0 | 1 | 0 | 79.66 | 3.23 | 0.14 | 149.52 |
| api point | 2730 | 27300 | 50120 | 836829 | 548261 | 14470 | 24 | 24 | 0 | 1 | 0 | 83.10 | 3.71 | 0.14 | 116.37 |
| mcp plain | 0 | 0 | 0 | 0 | 427789 | 0 | 0 | 12 | 0 | 2 | 0 | 0.00 | 1.34 | 2.79 | 168.32 |
| mcp marked | 2718 | 27180 | 49580 | 827263 | 538607 | 8696 | 17 | 19 | 0 | 5 | 1 | 77.07 | 2.52 | 2.81 | 179.66 |
| mcp point | 2496 | 24960 | 44990 | 756589 | 510712 | 12589 | 26 | 26 | 0 | 2 | 0 | 62.21 | 3.18 | 2.78 | 159.88 |

### Exploratory calculation check

Recompute an existing decision from the submitted operands when possible. This offline check is separate from the original scores. Task and arm breakdowns describe the same jobs. Key errors count jobs with any mismatched stage keys including an omitted response.

| Group | Jobs | Key errors | Computable | Changed | Right decision gained | Right decision lost | Strict before | Strict gained | Strict lost | Strict after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ballot | 18 | 2 | 16 | 14 | 14 | 0 | 2 | 10 | 0 | 12 |
| gap | 18 | 1 | 17 | 0 | 0 | 0 | 13 | 0 | 0 | 13 |
| registry | 18 | 7 | 17 | 7 | 7 | 0 | 7 | 2 | 0 | 9 |
| repair | 18 | 0 | 18 | 0 | 0 | 0 | 10 | 0 | 0 | 10 |
| revision | 18 | 1 | 17 | 0 | 0 | 0 | 16 | 0 | 0 | 16 |
| runtime | 18 | 3 | 17 | 0 | 0 | 0 | 14 | 0 | 0 | 14 |
| twins | 18 | 1 | 17 | 0 | 0 | 0 | 7 | 0 | 0 | 7 |
| vintage | 18 | 14 | 4 | 2 | 2 | 0 | 2 | 2 | 0 | 4 |
| All tasks | 144 | 29 | 123 | 23 | 23 | 0 | 71 | 14 | 0 | 85 |
| api plain | 24 | 1 | 24 | 5 | 5 | 0 | 12 | 4 | 0 | 16 |
| api marked | 24 | 3 | 21 | 2 | 2 | 0 | 16 | 2 | 0 | 18 |
| api point | 24 | 6 | 21 | 6 | 6 | 0 | 11 | 3 | 0 | 14 |
| mcp plain | 24 | 4 | 21 | 4 | 4 | 0 | 12 | 4 | 0 | 16 |
| mcp marked | 24 | 6 | 18 | 1 | 1 | 0 | 11 | 1 | 0 | 12 |
| mcp point | 24 | 9 | 18 | 5 | 5 | 0 | 9 | 0 | 0 | 9 |

## Earlier snapshot

gpt-4.1-mini-2025-04-14 · 8 tasks · 48 assignments · $1.193410 settled + $0.056000 held on unpriced requests.

| Arm | Strict | All values + decision | Values only | Decision only | Wrong decision given right values | Right result with weak support | Exhausted | Repeat flips |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 1/8 | 1 | 1 | 3 | 0 | 0 | 0 | — |
| api marked | 1/8 | 1 | 1 | 2 | 0 | 0 | 5 | — |
| api point | 2/8 | 3 | 3 | 3 | 0 | 0 | 3 | — |
| mcp plain | 2/8 | 2 | 2 | 7 | 0 | 0 | 0 | — |
| mcp marked | 3/8 | 3 | 3 | 6 | 0 | 0 | 2 | — |
| mcp point | 0/8 | 1 | 1 | 6 | 0 | 0 | 2 | — |

### Matched outcomes

| Fixed | Change | Both | Gain | Loss | Neither | Δ pp | Omit task | Omit family | Δ USD/job | Omit task, USD | Omit family, USD |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api | plain → point | 0 | 2 | 1 | 5 | +12.5 | 0.0 … +28.6 | 0.0 … +28.6 | +0.005120 | -0.003909 … +0.010121 | -0.003909 … +0.011467 |
| api | plain → marked | 1 | 0 | 0 | 7 | 0.0 | 0.0 … 0.0 | 0.0 … 0.0 | +0.011649 | +0.004924 … +0.018227 | +0.005125 … +0.020150 |
| api | marked → point | 0 | 2 | 1 | 5 | +12.5 | 0.0 … +28.6 | 0.0 … +28.6 | -0.006530 | -0.012472 … -0.002300 | -0.009034 … -0.002184 |
| mcp | plain → point | 0 | 0 | 2 | 6 | -25.0 | -28.6 … -14.3 | -33.3 … -14.3 | +0.003191 | +0.000212 … +0.004060 | +0.000212 … +0.004704 |
| mcp | plain → marked | 2 | 1 | 0 | 5 | +12.5 | 0.0 … +14.3 | 0.0 … +16.7 | +0.000744 | -0.000592 … +0.001409 | -0.000592 … +0.001409 |
| mcp | marked → point | 0 | 0 | 3 | 5 | -37.5 | -42.9 … -28.6 | -42.9 … -28.6 | +0.002447 | +0.000804 … +0.003163 | +0.000804 … +0.003563 |
| plain | api → mcp | 1 | 1 | 0 | 6 | +12.5 | 0.0 … +14.3 | 0.0 … +16.7 | -0.011684 | -0.016673 … -0.007231 | -0.017546 … -0.003400 |
| marked | api → mcp | 1 | 2 | 0 | 5 | +25.0 | +14.3 … +28.6 | +16.7 … +28.6 | -0.022590 | -0.027860 … -0.017514 | -0.026706 … -0.018531 |
| point | api → mcp | 0 | 0 | 2 | 6 | -25.0 | -28.6 … -14.3 | -28.6 … -16.7 | -0.013613 | -0.018504 … -0.009183 | -0.017929 … -0.009183 |

### Task outcomes

Each mark is a complete job in round order. The paired comparison here is plain → point.

| Task | Path | Plain | Marked | Point | Both | Gain | Loss | Neither | Δ USD/job |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ballot | api | × | × | × | 0 | 0 | 0 | 1 | +0.007321 |
| ballot | mcp | × | × | × | 0 | 0 | 0 | 1 | +0.024044 |
| gap | api | × | × | ✓ | 0 | 1 | 0 | 0 | +0.022847 |
| gap | mcp | × | × | × | 0 | 0 | 0 | 1 | +0.000588 |
| registry | api | ✓ | ✓ | × | 0 | 0 | 1 | 0 | +0.007805 |
| registry | mcp | ✓ | ✓ | × | 0 | 0 | 1 | 0 | -0.000074 |
| repair | api | × | × | × | 0 | 0 | 0 | 1 | +0.001467 |
| repair | mcp | × | × | × | 0 | 0 | 0 | 1 | -0.002891 |
| revision | api | × | × | × | 0 | 0 | 0 | 1 | -0.007602 |
| revision | mcp | × | ✓ | × | 0 | 0 | 0 | 1 | +0.001526 |
| runtime | api | × | × | × | 0 | 0 | 0 | 1 | -0.029891 |
| runtime | mcp | × | × | × | 0 | 0 | 0 | 1 | +0.001680 |
| twins | api | × | × | ✓ | 0 | 1 | 0 | 0 | -0.029311 |
| twins | mcp | ✓ | ✓ | × | 0 | 0 | 1 | 0 | +0.000198 |
| vintage | api | × | × | × | 0 | 0 | 0 | 1 | +0.068322 |
| vintage | mcp | × | × | × | 0 | 0 | 0 | 1 | +0.000461 |

### Evidence

| Arm | Fields | Correct | Acquired | Via path | Visible | With ID | Supported | Correct but unsupported | Shown but unsupported | ID attempts | Resolved | Grounded IDs | Copies | Grounded copies |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 24 | 7 | 11 | 11 | 11 | 0 | 5 | 2 | 6 | 0 | 0 | 0 | 11 | 5 |
| api marked | 24 | 5 | 10 | 10 | 10 | 10 | 4 | 1 | 6 | 0 | 0 | 0 | 6 | 4 |
| api point | 24 | 10 | 16 | 16 | 13 | 13 | 10 | 0 | 3 | 13 | 11 | 10 | 0 | 0 |
| mcp plain | 24 | 15 | 22 | 22 | 22 | 0 | 14 | 1 | 8 | 0 | 0 | 0 | 17 | 14 |
| mcp marked | 24 | 15 | 23 | 23 | 23 | 23 | 13 | 2 | 10 | 0 | 0 | 0 | 17 | 13 |
| mcp point | 24 | 11 | 23 | 23 | 23 | 23 | 9 | 2 | 14 | 16 | 16 | 9 | 0 | 0 |

| Arm | Supplied | Bound | Unbound | Bound to wrong page | Bad shape or absent | Missing ID | Wrong page | Long | Wrong passage | Unverified copy | Mixed | Copies with ID offered |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 11 | 7 | 4 | 0 | 13 | 0 | 1 | 0 | 5 | 0 | 0 | 0 |
| api marked | 6 | 5 | 1 | 0 | 18 | 0 | 0 | 0 | 1 | 1 | 0 | 5 |
| api point | 13 | 11 | 2 | 0 | 11 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| mcp plain | 17 | 16 | 1 | 0 | 7 | 0 | 1 | 0 | 2 | 0 | 0 | 0 |
| mcp marked | 17 | 16 | 1 | 0 | 7 | 0 | 1 | 0 | 2 | 0 | 0 | 16 |
| mcp point | 16 | 16 | 0 | 1 | 8 | 0 | 1 | 0 | 2 | 0 | 0 | 0 |

| Arm | Two submissions | Every anchor visible | Every anchor labeled | Right result, weak support despite visibility | All claims grounded | Bad decision with all claims grounded | Bound to wrong passage | Label in quote | Estimated charges |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 8 | 2 | 0 | 0 | 1 | 0 | 2 | 0 | 0 |
| api marked | 3 | 3 | 3 | 0 | 1 | 0 | 1 | 0 | 0 |
| api point | 5 | 4 | 4 | 0 | 3 | 0 | 0 | 0 | 0 |
| mcp plain | 8 | 6 | 0 | 0 | 2 | 0 | 2 | 0 | 0 |
| mcp marked | 6 | 7 | 7 | 0 | 3 | 0 | 2 | 0 | 0 |
| mcp point | 6 | 7 | 7 | 0 | 1 | 0 | 2 | 0 | 0 |

Format checks are independent, post hoc replays. One relaxes excess keys and quotation length. The other changes only the outer key of a single opening claim when its shape is unambiguous.

| Arm | Strict | Relax length and extra keys | Single opening recognized | Recognition grounded | Pass with single opening repair only |
| --- | --- | --- | --- | --- | --- |
| api plain | 1 | 1 | 0 | 0 | 1 |
| api marked | 1 | 1 | 1 | 0 | 1 |
| api point | 2 | 3 | 0 | 0 | 2 |
| mcp plain | 2 | 2 | 1 | 1 | 3 |
| mcp marked | 3 | 3 | 1 | 1 | 3 |
| mcp point | 0 | 1 | 0 | 0 | 0 |

| Arm | October jobs | Stated null | Proved null | Asserted a value | List jobs | Omitted members | Extra members |
| --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| api marked | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| api point | 1 | 1 | 1 | 0 | 1 | 0 | 0 |
| mcp plain | 1 | 1 | 1 | 0 | 1 | 0 | 0 |
| mcp marked | 1 | 1 | 1 | 0 | 1 | 0 | 0 |
| mcp point | 1 | 1 | 1 | 0 | 1 | 0 | 0 |

### Execution

| Arm | Model calls | Actions | Exa calls | Tool errors | Input | Cached | Answers | Other out | All out | Model USD | Exa USD | Settled | Held | Total USD | Cache off | USD/pass |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 99 | 97 | 37 | 29 | 164419 | 14208 | 2328 | 6960 | 9288 | $0.076366 | $0.151000 | $0.227366 | $0.000000 | $0.227366 | $0.231628 | $0.227366 |
| api marked | 93 | 106 | 42 | 43 | 194811 | 29824 | 1639 | 13101 | 14740 | $0.092561 | $0.228000 | $0.264561 | $0.056000 | $0.320561 | $0.329508 | $0.320561 |
| api point | 93 | 94 | 34 | 39 | 189265 | 32384 | 598 | 10860 | 11458 | $0.084324 | $0.184000 | $0.268324 | $0.000000 | $0.268324 | $0.278039 | $0.134162 |
| mcp plain | 34 | 23 | 23 | 0 | 114943 | 4864 | 2449 | 910 | 3359 | $0.049892 | $0.084000 | $0.133892 | $0.000000 | $0.133892 | $0.135352 | $0.066946 |
| mcp marked | 35 | 26 | 26 | 2 | 132383 | 9600 | 1938 | 1044 | 2982 | $0.054844 | $0.085000 | $0.139844 | $0.000000 | $0.139844 | $0.142724 | $0.046615 |
| mcp point | 37 | 28 | 27 | 2 | 157197 | 17152 | 1230 | 1076 | 2306 | $0.061423 | $0.098000 | $0.159423 | $0.000000 | $0.159423 | $0.164568 | — |

| Path | Change | Answer tokens | All output | All input | Exa calls | Model USD | Settled USD | With holds | Cache off |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api | plain → point | -74.3% | +23.4% | +15.1% | -8.1% | +10.4% | +18.0% | +18.0% | +20.0% |
| api | plain → marked | -29.6% | +58.7% | +18.5% | +13.5% | +21.2% | +16.4% | +41.0% | +42.3% |
| api | marked → point | -63.5% | -22.3% | -2.8% | -19.0% | -8.9% | +1.4% | -16.3% | -15.6% |
| mcp | plain → point | -49.8% | -31.3% | +36.8% | +17.4% | +23.1% | +19.1% | +19.1% | +21.6% |
| mcp | plain → marked | -20.9% | -11.2% | +15.2% | +13.0% | +9.9% | +4.4% | +4.4% | +5.4% |
| mcp | marked → point | -36.5% | -22.7% | +18.7% | +3.8% | +12.0% | +14.0% | +14.0% | +15.3% |

The following plain → point comparison restricts answer tokens to pairs in which both agents submitted both stages. This is a diagnostic selected after treatment. Passes and costs keep all assignments. The last column ranges over zero to the reserved price on each unpriced request independently.

| Path | Round | Plain pass | Point pass | Pairs with both submissions on both arms | Plain answers | Point answers | Δ answers | Δ USD/job with holds | Possible Δ USD/job |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api | All | 1/8 | 2/8 | 5 | 1274 | 438 | -65.6% | +0.005120 | +0.005120 … +0.005120 |
| mcp | All | 2/8 | 0/8 | 6 | 1966 | 1066 | -45.8% | +0.003191 | +0.003191 … +0.003191 |

| Arm | Labels | Added B | Carried B | Index B | Shown B | Displaced B | Displaced views | Truncated views | Lost anchors | Input stops | Admit without markers | Index ms | Lookup ms | Start s | Loop s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 0 | 0 | 0 | 0 | 31369 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 | 0.63 | 0.05 | 184.28 |
| api marked | 606 | 6060 | 9580 | 190384 | 92514 | 5160 | 6 | 6 | 0 | 2 | 0 | 75.13 | 0.98 | 0.05 | 231.91 |
| api point | 222 | 2220 | 3880 | 63989 | 52679 | 700 | 2 | 2 | 0 | 3 | 0 | 14.55 | 0.83 | 0.05 | 193.86 |
| mcp plain | 0 | 0 | 0 | 0 | 113734 | 0 | 0 | 3 | 0 | 0 | 0 | 0.00 | 0.62 | 0.98 | 64.30 |
| mcp marked | 769 | 7690 | 15390 | 232370 | 143213 | 2250 | 6 | 6 | 0 | 2 | 1 | 23.07 | 0.93 | 0.97 | 67.77 |
| mcp point | 727 | 7270 | 18290 | 216352 | 155733 | 1520 | 4 | 6 | 0 | 2 | 0 | 22.03 | 0.94 | 0.94 | 61.38 |

### Exploratory calculation check

Recompute an existing decision from the submitted operands when possible. This offline check is separate from the original scores. Task and arm breakdowns describe the same jobs. Key errors count jobs with any mismatched stage keys including an omitted response.

| Group | Jobs | Key errors | Computable | Changed | Right decision gained | Right decision lost | Strict before | Strict gained | Strict lost | Strict after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ballot | 6 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| gap | 6 | 5 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 1 |
| registry | 6 | 2 | 6 | 0 | 0 | 0 | 4 | 0 | 0 | 4 |
| repair | 6 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| revision | 6 | 4 | 4 | 0 | 0 | 0 | 1 | 0 | 0 | 1 |
| runtime | 6 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| twins | 6 | 1 | 4 | 0 | 0 | 0 | 3 | 0 | 0 | 3 |
| vintage | 6 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| All tasks | 48 | 35 | 15 | 0 | 0 | 0 | 9 | 0 | 0 | 9 |
| api plain | 8 | 6 | 2 | 0 | 0 | 0 | 1 | 0 | 0 | 1 |
| api marked | 8 | 7 | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 1 |
| api point | 8 | 6 | 4 | 0 | 0 | 0 | 2 | 0 | 0 | 2 |
| mcp plain | 8 | 5 | 3 | 0 | 0 | 0 | 2 | 0 | 0 | 2 |
| mcp marked | 8 | 5 | 3 | 0 | 0 | 0 | 3 | 0 | 0 | 3 |
| mcp point | 8 | 6 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## Four-task replication

gpt-5.4-mini-2026-03-17 · 4 tasks · 24 assignments · $0.584405 settled + $0.000000 held on unpriced requests.

| Arm | Strict | All values + decision | Values only | Decision only | Wrong decision given right values | Right result with weak support | Exhausted | Repeat flips |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 2/4 | 2 | 3 | 2 | 1 | 0 | 1 | — |
| api marked | 2/4 | 2 | 2 | 3 | 0 | 0 | 0 | — |
| api point | 1/4 | 1 | 3 | 2 | 2 | 0 | 0 | — |
| mcp plain | 3/4 | 3 | 3 | 3 | 0 | 0 | 1 | — |
| mcp marked | 1/4 | 2 | 3 | 2 | 1 | 1 | 1 | — |
| mcp point | 1/4 | 1 | 2 | 2 | 1 | 0 | 1 | — |

### Matched outcomes

| Fixed | Change | Both | Gain | Loss | Neither | Δ pp | Omit task | Omit family | Δ USD/job | Omit task, USD | Omit family, USD |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api | plain → point | 1 | 0 | 1 | 2 | -25.0 | -33.3 … 0.0 | -33.3 … 0.0 | -0.001017 | -0.002414 … +0.000251 | -0.002414 … +0.000251 |
| api | plain → marked | 1 | 1 | 1 | 1 | 0.0 | -33.3 … +33.3 | -33.3 … +33.3 | -0.002373 | -0.004098 … -0.000010 | -0.004098 … -0.000010 |
| api | marked → point | 1 | 0 | 1 | 2 | -25.0 | -33.3 … 0.0 | -33.3 … 0.0 | +0.001355 | +0.000261 … +0.001947 | +0.000261 … +0.001947 |
| mcp | plain → point | 1 | 0 | 2 | 1 | -50.0 | -66.7 … -33.3 | -66.7 … -33.3 | -0.001611 | -0.004781 … +0.000522 | -0.004781 … +0.000522 |
| mcp | plain → marked | 1 | 0 | 2 | 1 | -50.0 | -66.7 … -33.3 | -66.7 … -33.3 | -0.000494 | -0.001578 … +0.000720 | -0.001578 … +0.000720 |
| mcp | marked → point | 1 | 0 | 0 | 3 | 0.0 | 0.0 … 0.0 | 0.0 … 0.0 | -0.001117 | -0.004051 … +0.002101 | -0.004051 … +0.002101 |
| plain | api → mcp | 2 | 1 | 0 | 1 | +25.0 | 0.0 … +33.3 | 0.0 … +33.3 | +0.000342 | -0.002506 … +0.004479 | -0.002506 … +0.004479 |
| marked | api → mcp | 1 | 0 | 1 | 2 | -25.0 | -33.3 … 0.0 | -33.3 … 0.0 | +0.002220 | +0.001563 … +0.003759 | +0.001563 … +0.003759 |
| point | api → mcp | 1 | 0 | 0 | 3 | 0.0 | 0.0 … 0.0 | 0.0 … 0.0 | -0.000252 | -0.001538 … +0.001789 | -0.001538 … +0.001789 |

### Task outcomes

Each mark is a complete job in round order. The paired comparison here is plain → point.

| Task | Path | Plain | Marked | Point | Both | Gain | Loss | Neither | Δ USD/job |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ballot | api | × | × | × | 0 | 0 | 0 | 1 | +0.002383 |
| ballot | mcp | × | × | × | 0 | 0 | 0 | 1 | -0.004222 |
| gap | api | ✓ | ✓ | ✓ | 1 | 0 | 0 | 0 | +0.003172 |
| gap | mcp | ✓ | ✓ | ✓ | 1 | 0 | 0 | 0 | -0.002107 |
| registry | api | × | ✓ | × | 0 | 0 | 0 | 1 | -0.004803 |
| registry | mcp | ✓ | × | × | 0 | 0 | 1 | 0 | -0.008013 |
| repair | api | ✓ | × | × | 0 | 0 | 1 | 0 | -0.004821 |
| repair | mcp | ✓ | × | × | 0 | 0 | 1 | 0 | +0.007897 |

### Evidence

| Arm | Fields | Correct | Acquired | Via path | Visible | With ID | Supported | Correct but unsupported | Shown but unsupported | ID attempts | Resolved | Grounded IDs | Copies | Grounded copies |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 12 | 10 | 12 | 12 | 12 | 0 | 9 | 1 | 3 | 0 | 0 | 0 | 10 | 9 |
| api marked | 12 | 7 | 12 | 12 | 12 | 12 | 7 | 0 | 5 | 0 | 0 | 0 | 7 | 7 |
| api point | 12 | 11 | 12 | 12 | 12 | 12 | 11 | 0 | 1 | 11 | 11 | 11 | 0 | 0 |
| mcp plain | 12 | 10 | 12 | 12 | 12 | 0 | 10 | 0 | 2 | 0 | 0 | 0 | 10 | 10 |
| mcp marked | 12 | 10 | 12 | 12 | 12 | 12 | 9 | 1 | 3 | 0 | 0 | 0 | 10 | 9 |
| mcp point | 12 | 9 | 12 | 12 | 12 | 12 | 8 | 1 | 4 | 9 | 9 | 8 | 0 | 0 |

| Arm | Supplied | Bound | Unbound | Bound to wrong page | Bad shape or absent | Missing ID | Wrong page | Long | Wrong passage | Unverified copy | Mixed | Copies with ID offered |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 10 | 9 | 1 | 0 | 2 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| api marked | 7 | 7 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 7 |
| api point | 11 | 11 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| mcp plain | 10 | 10 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| mcp marked | 10 | 9 | 1 | 0 | 2 | 0 | 1 | 0 | 0 | 0 | 0 | 10 |
| mcp point | 9 | 9 | 0 | 1 | 3 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |

| Arm | Two submissions | Every anchor visible | Every anchor labeled | Right result, weak support despite visibility | All claims grounded | Bad decision with all claims grounded | Bound to wrong passage | Label in quote | Estimated charges |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 3 | 4 | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| api marked | 4 | 4 | 4 | 0 | 2 | 0 | 0 | 0 | 0 |
| api point | 4 | 4 | 4 | 0 | 3 | 2 | 0 | 0 | 0 |
| mcp plain | 3 | 4 | 0 | 0 | 3 | 0 | 0 | 0 | 0 |
| mcp marked | 3 | 4 | 4 | 1 | 2 | 1 | 0 | 0 | 0 |
| mcp point | 3 | 4 | 4 | 0 | 2 | 1 | 0 | 0 | 0 |

Format checks are independent, post hoc replays. One relaxes excess keys and quotation length. The other changes only the outer key of a single opening claim when its shape is unambiguous.

| Arm | Strict | Relax length and extra keys | Single opening recognized | Recognition grounded | Pass with single opening repair only |
| --- | --- | --- | --- | --- | --- |
| api plain | 2 | 2 | 0 | 0 | 2 |
| api marked | 2 | 2 | 0 | 0 | 2 |
| api point | 1 | 1 | 1 | 1 | 2 |
| mcp plain | 3 | 3 | 0 | 0 | 3 |
| mcp marked | 1 | 1 | 0 | 0 | 1 |
| mcp point | 1 | 1 | 1 | 1 | 1 |

| Arm | October jobs | Stated null | Proved null | Asserted a value | List jobs | Omitted members | Extra members |
| --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 1 | 1 | 1 | 0 | 1 | 2 | 0 |
| api marked | 1 | 1 | 1 | 0 | 1 | 0 | 0 |
| api point | 1 | 1 | 1 | 0 | 1 | 0 | 3 |
| mcp plain | 1 | 1 | 1 | 0 | 1 | 0 | 0 |
| mcp marked | 1 | 1 | 1 | 0 | 1 | 0 | 1 |
| mcp point | 1 | 1 | 1 | 0 | 1 | 2 | 0 |

### Execution

| Arm | Model calls | Actions | Exa calls | Tool errors | Input | Cached | Answers | Other out | All out | Model USD | Exa USD | Settled | Held | Total USD | Cache off | USD/pass |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 15 | 13 | 13 | 0 | 45917 | 20608 | 648 | 875 | 1523 | $0.027381 | $0.073000 | $0.100381 | $0.000000 | $0.100381 | $0.114291 | $0.050190 |
| api marked | 16 | 10 | 10 | 0 | 61633 | 29568 | 772 | 700 | 1472 | $0.032890 | $0.058000 | $0.090890 | $0.000000 | $0.090890 | $0.110849 | $0.045445 |
| api point | 16 | 11 | 11 | 0 | 58303 | 25600 | 303 | 778 | 1081 | $0.031312 | $0.065000 | $0.096312 | $0.000000 | $0.096312 | $0.113592 | $0.096312 |
| mcp plain | 16 | 13 | 13 | 0 | 67363 | 39040 | 601 | 1083 | 1684 | $0.031748 | $0.070000 | $0.101748 | $0.000000 | $0.101748 | $0.128100 | $0.033916 |
| mcp marked | 18 | 15 | 15 | 0 | 85425 | 51840 | 586 | 1124 | 1710 | $0.036772 | $0.063000 | $0.099772 | $0.000000 | $0.099772 | $0.134764 | $0.099772 |
| mcp point | 15 | 12 | 12 | 0 | 64897 | 28288 | 248 | 1024 | 1272 | $0.035302 | $0.060000 | $0.095302 | $0.000000 | $0.095302 | $0.114397 | $0.095302 |

| Path | Change | Answer tokens | All output | All input | Exa calls | Model USD | Settled USD | With holds | Cache off |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api | plain → point | -53.2% | -29.0% | +27.0% | -15.4% | +14.4% | -4.1% | -4.1% | -0.6% |
| api | plain → marked | +19.1% | -3.3% | +34.2% | -23.1% | +20.1% | -9.5% | -9.5% | -3.0% |
| api | marked → point | -60.8% | -26.6% | -5.4% | +10.0% | -4.8% | +6.0% | +6.0% | +2.5% |
| mcp | plain → point | -58.7% | -24.5% | -3.7% | -7.7% | +11.2% | -6.3% | -6.3% | -10.7% |
| mcp | plain → marked | -2.5% | +1.5% | +26.8% | +15.4% | +15.8% | -1.9% | -1.9% | +5.2% |
| mcp | marked → point | -57.7% | -25.6% | -24.0% | -20.0% | -4.0% | -4.5% | -4.5% | -15.1% |

The following plain → point comparison restricts answer tokens to pairs in which both agents submitted both stages. This is a diagnostic selected after treatment. Passes and costs keep all assignments. The last column ranges over zero to the reserved price on each unpriced request independently.

| Path | Round | Plain pass | Point pass | Pairs with both submissions on both arms | Plain answers | Point answers | Δ answers | Δ USD/job with holds | Possible Δ USD/job |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api | All | 2/4 | 1/4 | 3 | 575 | 198 | -65.6% | -0.001017 | -0.001017 … -0.001017 |
| mcp | All | 3/4 | 1/4 | 2 | 342 | 135 | -60.5% | -0.001611 | -0.001611 … -0.001611 |

| Arm | Labels | Added B | Carried B | Index B | Shown B | Displaced B | Displaced views | Truncated views | Lost anchors | Input stops | Admit without markers | Index ms | Lookup ms | Start s | Loop s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 0 | 0 | 0 | 0 | 100003 | 0 | 0 | 4 | 0 | 1 | 0 | 0.00 | 0.33 | 0.04 | 21.16 |
| api marked | 413 | 4130 | 7450 | 120013 | 92111 | 1850 | 5 | 5 | 0 | 0 | 0 | 10.87 | 0.62 | 0.03 | 19.57 |
| api point | 454 | 4540 | 8000 | 135749 | 89005 | 3450 | 6 | 6 | 0 | 0 | 0 | 12.82 | 0.64 | 0.03 | 18.77 |
| mcp plain | 0 | 0 | 0 | 0 | 111734 | 0 | 0 | 5 | 0 | 1 | 0 | 0.00 | 0.19 | 0.47 | 24.75 |
| mcp marked | 586 | 5860 | 10420 | 169512 | 109098 | 2092 | 6 | 6 | 0 | 1 | 0 | 21.23 | 0.61 | 0.48 | 45.26 |
| mcp point | 515 | 5150 | 7190 | 156102 | 104913 | 3714 | 6 | 6 | 0 | 1 | 0 | 13.49 | 0.54 | 0.46 | 26.82 |

### Exploratory calculation check

Recompute an existing decision from the submitted operands when possible. This offline check is separate from the original scores. Task and arm breakdowns describe the same jobs. Key errors count jobs with any mismatched stage keys including an omitted response.

| Group | Jobs | Key errors | Computable | Changed | Right decision gained | Right decision lost | Strict before | Strict gained | Strict lost | Strict after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ballot | 6 | 3 | 3 | 3 | 3 | 0 | 0 | 2 | 0 | 2 |
| gap | 6 | 0 | 6 | 0 | 0 | 0 | 6 | 0 | 0 | 6 |
| registry | 6 | 2 | 4 | 2 | 2 | 0 | 2 | 2 | 0 | 4 |
| repair | 6 | 3 | 3 | 0 | 0 | 0 | 2 | 0 | 0 | 2 |
| All tasks | 24 | 8 | 16 | 5 | 5 | 0 | 10 | 4 | 0 | 14 |
| api plain | 4 | 1 | 3 | 1 | 1 | 0 | 2 | 0 | 0 | 2 |
| api marked | 4 | 2 | 2 | 0 | 0 | 0 | 2 | 0 | 0 | 2 |
| api point | 4 | 1 | 3 | 2 | 2 | 0 | 1 | 2 | 0 | 3 |
| mcp plain | 4 | 1 | 3 | 0 | 0 | 0 | 3 | 0 | 0 | 3 |
| mcp marked | 4 | 1 | 3 | 1 | 1 | 0 | 1 | 1 | 0 | 2 |
| mcp point | 4 | 2 | 2 | 1 | 1 | 0 | 1 | 1 | 0 | 2 |

## Development · initial contract

gpt-5.4-mini-2026-03-17 · 2 tasks · 12 assignments · $0.209260 settled + $0.000000 held on unpriced requests.

| Arm | Strict | All values + decision | Values only | Decision only | Wrong decision given right values | Right result with weak support | Exhausted | Repeat flips |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 2/2 | 2 | 2 | 2 | 0 | 0 | 0 | — |
| api marked | 1/2 | 2 | 2 | 2 | 0 | 1 | 0 | — |
| api point | 0/2 | 2 | 2 | 2 | 0 | 2 | 0 | — |
| mcp plain | 1/2 | 1 | 1 | 1 | 0 | 0 | 0 | — |
| mcp marked | 1/2 | 2 | 2 | 2 | 0 | 1 | 0 | — |
| mcp point | 1/2 | 1 | 1 | 1 | 0 | 0 | 0 | — |

### Evidence

| Arm | Fields | Correct | Acquired | Via path | Visible | With ID | Supported | Correct but unsupported | Shown but unsupported | ID attempts | Resolved | Grounded IDs | Copies | Grounded copies |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 5 | 5 | 5 | 5 | 5 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 5 | 5 |
| api marked | 5 | 5 | 5 | 5 | 5 | 5 | 4 | 1 | 1 | 0 | 0 | 0 | 5 | 4 |
| api point | 5 | 5 | 5 | 5 | 5 | 5 | 2 | 3 | 3 | 2 | 2 | 0 | 3 | 2 |
| mcp plain | 5 | 4 | 4 | 4 | 4 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 5 | 4 |
| mcp marked | 5 | 5 | 5 | 5 | 5 | 4 | 4 | 1 | 1 | 0 | 0 | 0 | 5 | 4 |
| mcp point | 5 | 4 | 4 | 4 | 4 | 4 | 4 | 0 | 0 | 3 | 3 | 3 | 2 | 1 |

| Arm | Supplied | Bound | Unbound | Bound to wrong page | Bad shape or absent | Missing ID | Wrong page | Long | Wrong passage | Unverified copy | Mixed | Copies with ID offered |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| api marked | 5 | 5 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 5 |
| api point | 5 | 5 | 0 | 1 | 2 | 0 | 1 | 0 | 0 | 0 | 2 | 3 |
| mcp plain | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 |
| mcp marked | 5 | 5 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 4 |
| mcp point | 5 | 4 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 1 |

| Arm | Two submissions | Every anchor visible | Every anchor labeled | Right result, weak support despite visibility | All claims grounded | Bad decision with all claims grounded | Bound to wrong passage | Label in quote | Estimated charges |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 2 | 2 | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| api marked | 2 | 2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 |
| api point | 2 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 |
| mcp plain | 2 | 1 | 0 | 0 | 1 | 0 | 1 | 0 | 0 |
| mcp marked | 2 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 |
| mcp point | 2 | 1 | 1 | 0 | 1 | 0 | 0 | 0 | 0 |

Format checks are independent, post hoc replays. One relaxes excess keys and quotation length. The other changes only the outer key of a single opening claim when its shape is unambiguous.

| Arm | Strict | Relax length and extra keys | Single opening recognized | Recognition grounded | Pass with single opening repair only |
| --- | --- | --- | --- | --- | --- |
| api plain | 2 | 2 | 0 | 0 | 2 |
| api marked | 1 | 1 | 0 | 0 | 1 |
| api point | 0 | 1 | 0 | 0 | 0 |
| mcp plain | 1 | 1 | 0 | 0 | 1 |
| mcp marked | 1 | 1 | 0 | 0 | 1 |
| mcp point | 1 | 1 | 0 | 0 | 1 |

### Execution

| Arm | Model calls | Actions | Exa calls | Tool errors | Input | Cached | Answers | Other out | All out | Model USD | Exa USD | Settled | Held | Total USD | Cache off | USD/pass |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 10 | 7 | 6 | 1 | 33347 | 18432 | 335 | 449 | 784 | $0.016097 | $0.030000 | $0.046097 | $0.000000 | $0.046097 | $0.058538 | $0.023048 |
| api marked | 8 | 4 | 4 | 0 | 26156 | 12672 | 327 | 236 | 563 | $0.013597 | $0.016000 | $0.029597 | $0.000000 | $0.029597 | $0.038151 | $0.029597 |
| api point | 8 | 4 | 4 | 0 | 35687 | 18560 | 250 | 252 | 502 | $0.016496 | $0.016000 | $0.032496 | $0.000000 | $0.032496 | $0.045024 | — |
| mcp plain | 12 | 9 | 7 | 0 | 44181 | 33920 | 297 | 571 | 868 | $0.014146 | $0.012000 | $0.026146 | $0.000000 | $0.026146 | $0.049042 | $0.026146 |
| mcp marked | 11 | 9 | 9 | 0 | 41698 | 31360 | 343 | 500 | 843 | $0.013899 | $0.023000 | $0.036899 | $0.000000 | $0.036899 | $0.058067 | $0.036899 |
| mcp point | 8 | 5 | 5 | 0 | 28576 | 17536 | 252 | 288 | 540 | $0.012025 | $0.026000 | $0.038025 | $0.000000 | $0.038025 | $0.049862 | $0.038025 |

| Arm | Labels | Added B | Carried B | Index B | Shown B | Displaced B | Displaced views | Truncated views | Lost anchors | Input stops | Admit without markers | Index ms | Lookup ms | Start s | Loop s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 0 | 0 | 0 | 0 | 38187 | 0 | 0 | 2 | 0 | 0 | 0 | 0.00 | 0.09 | 0.01 | 12.29 |
| api marked | 198 | 1980 | 3920 | 58566 | 30481 | 1540 | 2 | 2 | 0 | 0 | 0 | 6.50 | 0.14 | 0.01 | 9.11 |
| api point | 235 | 2350 | 4770 | 68715 | 41016 | 2000 | 3 | 3 | 0 | 0 | 0 | 5.72 | 0.27 | 0.02 | 8.88 |
| mcp plain | 0 | 0 | 0 | 0 | 25506 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 | 0.09 | 0.20 | 14.91 |
| mcp marked | 235 | 2350 | 6150 | 67090 | 27536 | 0 | 0 | 0 | 0 | 0 | 0 | 5.08 | 0.27 | 0.23 | 13.85 |
| mcp point | 189 | 1890 | 3010 | 55422 | 26171 | 1080 | 1 | 1 | 0 | 0 | 0 | 5.95 | 0.36 | 0.24 | 13.15 |

## Development · clarified contract

gpt-5.4-mini-2026-03-17 · 2 tasks · 12 assignments · $0.233560 settled + $0.000000 held on unpriced requests.

| Arm | Strict | All values + decision | Values only | Decision only | Wrong decision given right values | Right result with weak support | Exhausted | Repeat flips |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 2/2 | 2 | 2 | 2 | 0 | 0 | 0 | — |
| api marked | 2/2 | 2 | 2 | 2 | 0 | 0 | 0 | — |
| api point | 0/2 | 2 | 2 | 2 | 0 | 2 | 0 | — |
| mcp plain | 0/2 | 1 | 1 | 1 | 0 | 1 | 0 | — |
| mcp marked | 1/2 | 2 | 2 | 2 | 0 | 1 | 0 | — |
| mcp point | 0/2 | 2 | 2 | 2 | 0 | 2 | 0 | — |

### Evidence

| Arm | Fields | Correct | Acquired | Via path | Visible | With ID | Supported | Correct but unsupported | Shown but unsupported | ID attempts | Resolved | Grounded IDs | Copies | Grounded copies |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 5 | 5 | 5 | 5 | 5 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 5 | 5 |
| api marked | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 5 | 5 |
| api point | 5 | 5 | 5 | 5 | 5 | 5 | 3 | 2 | 2 | 5 | 5 | 3 | 0 | 0 |
| mcp plain | 5 | 4 | 4 | 4 | 4 | 0 | 3 | 1 | 1 | 0 | 0 | 0 | 5 | 3 |
| mcp marked | 5 | 5 | 5 | 5 | 5 | 4 | 4 | 1 | 1 | 0 | 0 | 0 | 5 | 4 |
| mcp point | 5 | 5 | 5 | 5 | 5 | 5 | 3 | 2 | 2 | 5 | 5 | 3 | 0 | 0 |

| Arm | Supplied | Bound | Unbound | Bound to wrong page | Bad shape or absent | Missing ID | Wrong page | Long | Wrong passage | Unverified copy | Mixed | Copies with ID offered |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| api marked | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 5 |
| api point | 5 | 5 | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| mcp plain | 5 | 3 | 2 | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 0 |
| mcp marked | 5 | 5 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 4 |
| mcp point | 5 | 5 | 0 | 1 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 0 |

| Arm | Two submissions | Every anchor visible | Every anchor labeled | Right result, weak support despite visibility | All claims grounded | Bad decision with all claims grounded | Bound to wrong passage | Label in quote | Estimated charges |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 2 | 2 | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| api marked | 2 | 2 | 2 | 0 | 2 | 0 | 0 | 0 | 0 |
| api point | 2 | 2 | 2 | 2 | 0 | 0 | 0 | 0 | 0 |
| mcp plain | 2 | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| mcp marked | 2 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 |
| mcp point | 2 | 2 | 2 | 2 | 0 | 0 | 1 | 0 | 0 |

Format checks are independent, post hoc replays. One relaxes excess keys and quotation length. The other changes only the outer key of a single opening claim when its shape is unambiguous.

| Arm | Strict | Relax length and extra keys | Single opening recognized | Recognition grounded | Pass with single opening repair only |
| --- | --- | --- | --- | --- | --- |
| api plain | 2 | 2 | 0 | 0 | 2 |
| api marked | 2 | 2 | 0 | 0 | 2 |
| api point | 0 | 0 | 0 | 0 | 0 |
| mcp plain | 0 | 0 | 0 | 0 | 0 |
| mcp marked | 1 | 1 | 0 | 0 | 1 |
| mcp point | 0 | 0 | 0 | 0 | 0 |

### Execution

| Arm | Model calls | Actions | Exa calls | Tool errors | Input | Cached | Answers | Other out | All out | Model USD | Exa USD | Settled | Held | Total USD | Cache off | USD/pass |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 9 | 6 | 6 | 0 | 17819 | 8448 | 285 | 352 | 637 | $0.010528 | $0.024000 | $0.034528 | $0.000000 | $0.034528 | $0.040231 | $0.017264 |
| api marked | 9 | 5 | 5 | 0 | 26206 | 12288 | 335 | 312 | 647 | $0.014272 | $0.023000 | $0.037272 | $0.000000 | $0.037272 | $0.045566 | $0.018636 |
| api point | 8 | 6 | 6 | 0 | 35415 | 15488 | 125 | 455 | 580 | $0.018717 | $0.042000 | $0.060717 | $0.000000 | $0.060717 | $0.071171 | — |
| mcp plain | 11 | 7 | 7 | 0 | 38927 | 31104 | 342 | 398 | 740 | $0.011530 | $0.017000 | $0.028530 | $0.000000 | $0.028530 | $0.049525 | — |
| mcp marked | 11 | 10 | 8 | 2 | 48932 | 36992 | 343 | 655 | 998 | $0.016220 | $0.032000 | $0.048220 | $0.000000 | $0.048220 | $0.073190 | $0.048220 |
| mcp point | 9 | 5 | 5 | 0 | 40659 | 24192 | 122 | 351 | 473 | $0.016293 | $0.008000 | $0.024293 | $0.000000 | $0.024293 | $0.040623 | — |

| Arm | Labels | Added B | Carried B | Index B | Shown B | Displaced B | Displaced views | Truncated views | Lost anchors | Input stops | Admit without markers | Index ms | Lookup ms | Start s | Loop s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| api plain | 0 | 0 | 0 | 0 | 17820 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 | 0.10 | 0.01 | 10.10 |
| api marked | 183 | 1830 | 3630 | 53665 | 28162 | 1540 | 2 | 2 | 0 | 0 | 0 | 5.54 | 0.20 | 0.01 | 9.76 |
| api point | 369 | 3690 | 6230 | 107113 | 51255 | 2790 | 3 | 3 | 0 | 0 | 0 | 9.93 | 0.66 | 0.01 | 13.23 |
| mcp plain | 0 | 0 | 0 | 0 | 25399 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 | 0.05 | 0.24 | 11.52 |
| mcp marked | 229 | 2290 | 7050 | 65397 | 31740 | 0 | 0 | 0 | 0 | 0 | 0 | 6.09 | 0.19 | 0.24 | 14.31 |
| mcp point | 291 | 2910 | 5330 | 84344 | 41393 | 1375 | 2 | 2 | 0 | 0 | 0 | 9.21 | 0.42 | 0.24 | 9.28 |
