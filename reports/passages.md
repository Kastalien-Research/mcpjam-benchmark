# A passage ID preserves the evidence the agent chose

**Keep copying as the default in this host.** In the primary comparison, offering references made the agent's submissions much shorter. Every ID submitted under a requested field resolved to an actual displayed passage. The agent completed fewer fully grounded research jobs on both paths, and the cost differences were small and sensitive to task mix. Retain the ability to resolve a passage and test a more selective way to offer it.

[Run or replay](../docs/passages-reproduction.md) · [Plan and deviations](../docs/passages-plan.md) · [Detailed tables](passages-tables.md) · [Individual attempts](passages.csv) · [Evidence](../evidence/passages/index.json)

## What a recipient got

The primary comparison used GPT-5.4 mini on eight research jobs repeated three times through each interface. A pass means the agent returned the right values, evidence and decision in the requested format within budget. Resources below include every attempt. Costs include the maximum reserved for unpriced search rejections.

| Access | Format | All values and decision correct | Complete with evidence | All output tokens | Execution USD | USD per complete job |
|---|---|---:|---:|---:|---:|---:|
| API | Copy | 19/24 | 12/24 | 10,148 | $0.5760 | $0.0480 |
| API | Copy with labels | 19/24 | 16/24 | 10,143 | $0.6168 | $0.0386 |
| API | Prefer ID | 15/24 | 11/24 | 6,740 | $0.5624 | $0.0511 |
| MCP | Copy | 17/24 | 12/24 | 11,190 | $0.5439 | $0.0453 |
| MCP | Copy with labels | 17/24 | 11/24 | 11,500 | $0.5944 | $0.0540 |
| MCP | Prefer ID | 13/24 | 9/24 | 7,719 | $0.5557 | $0.0617 |

On the direct API, four pairs favored IDs and five favored ordinary copying. Seven passed both ways and eight failed both. On MCP, four favored IDs, seven favored copying, five passed both and eight failed both. With the same copy requirement on both paths, MCP and API each passed 12 jobs with nine shared passes.

The labeled-copy control changes the economic comparison. Against a host that already displays labels, allowing references lowered execution cost by 8.8% on the API and 6.5% on MCP. It also lost five and two grounded completions respectively. Introducing labels while still requiring copies cost 7.1% more on the API and 9.3% more on MCP than ordinary copying. A benchmark where both sides already paid for the labels would miss that cost.

A useful exception was the Python task with matching release dates on different branches. IDs passed all three API repeats and two of three MCP repeats. Plain copying passed zero and one, respectively. Several copied passages exceeded the word limit. On the complete SQLite roster, IDs passed zero of six attempts even though the agent read the relevant pages. Ordinary copying passed three and labeled copying four.

Treat the size of the gaps cautiously. The entire three-job gap on MCP appeared in round three, when plain copying went from three passes in each earlier round to six, while point stayed at three. On both MCP arms, 10 of 24 possible within-task pairs of repeat outcomes disagreed. On both API arms, eight of 24 disagreed. Dropping a source family at a time gave point minus plain differences of −19.0 to −4.8 percentage points on MCP and −22.2 to 0 on the API. The execution cost difference changed sign on either interface under the same check. The [tables](passages-tables.md#primary-comparison) retain every round, including the labeled-copy control.

**The direction on the API also depends on one output convention.** In a separate offline check we accepted a single correctly shaped opening claim even if the agent omitted or renamed the outer field. We kept the value, citation, original time boundary, second stage and grader fixed. This changed API results to 12/24 for plain and 13/24 for point, reversing the one-job gap. MCP finished 12/24 vs 10/24. All four newly passing jobs across the three formats were GDP attempts. The primary rule still matters for a program expecting a stable schema. A person reading the result might accept a differently named field.

## What changed from the first experiment

The [fixed-table test](references.md) gave both arms the same indexed passages. It measured the last step, where IDs cut output tokens by 52%. This time a fresh agent had to discover evidence, answer an opening question, then respond to a previously hidden change in the request. A final decision depended on information from both stages. The tasks deliberately create opportunities to confuse a source with a near neighbor.

| Format | Tool display | Evidence requested for each field |
|---|---|---|
| Plain | Native | Copy the URL and a passage |
| Marked | Inline labels consume the existing display budget | Still copy the URL and passage |
| Point | Same labeling algorithm | Prefer a resolvable ID, with a copy fallback |

The [plan](../docs/passages-plan.md) fixed three primary rounds on GPT-5.4 mini, eight tasks, both Exa paths and all three formats. This yields 144 attempts and 24 matched plain–point comparisons **per path**. Each format occupied each within-path position once per task. Each agent started with an empty workspace and had the same resource limits. The service could return different results on each attempt. Point compared with plain tests the whole intervention. The marked control helps distinguish a change in presentation from a change in what the user asks the model to return.

The feature lives in the benchmark host. It labels only passages the agent can already see and resolves them from the original observation. The MCP condition uses the published Exa 3.5.1 package with search, advanced search and fetch. The other path gives the agent a documented Exa API bridge. Both paths have private JavaScript workspaces. Only the API condition can call the service from JavaScript. These are separate matched comparisons of a host feature within each interface. The [paired tables](passages-tables.md) also compare interfaces with format held fixed.

An attempt passes only with both submissions in budget, the requested structure, all correct values, admissible evidence already visible when cited, and a correct final decision. Even a true claim with the wrong source fails. The [24 field checks](../src/passages/tasks.ts) span six source families. They are diagnostics within an attempt. Repeating eight deliberately difficult prompts gives eight task clusters, with two pairs sharing source families. The mix has no established population weights.

### Delivery correction from the four-service pilot

The original display counters included tool results ready when the runner declined to make the next model request. Replaying the boundaries with `npm run passages:replay -- --delivery` separates preparation from receipt. Of 432 primary field instances, the host prepared 429 and a model request carried 413. Every required passage was prepared for 142 of 144 jobs. The agent received all of them in 132 jobs, including 61 of the 73 strict failures. The ten differences occurred at input admission. None of those jobs received a grade based on an unseen citation. All 71 passes and every paired outcome stand.

The original CSV and tables keep their frozen host-display counters. For the corrected model counts use the delivery replay. The [four-service tables](services-tables.md) separate both columns.

## What the reference guaranteed

The host prepared the required evidence for all 144 fields in the point condition and assigned a usable ID to 140. The model received 140 of those fields and 136 of the offered IDs. **Every one of the 127 IDs submitted under a requested field resolved. Only 112 of those fields passed.** Four ordinary copies also passed. Thirteen fields had neither a usable copy nor a submitted ID under the requested key. For comparison, six of 137 ordinary copies could not be matched to a delivered URL and passage together. Missing fields are counted separately.

| Why a resolved ID failed the field check | Fields |
|---|---:|
| Right page, wrong passage | 8 |
| Different page from the required authority | 3 |
| ID combined with disallowed keys | 2 |
| Right passage, value contained extra parentheses | 2 |

Resolution establishes the identity of the selected passage. A user still needs to know whether it actually supports the claim and whether the conclusion follows. The marked control also shows that labels have consequences even when the user requests copies. In three runs on the two-branch Python task, all four quotations included host-added labels. The source pages lacked those labels.

There is an important grading limitation. Fourteen of 18 GDP attempts had a mismatched set of response keys in at least one stage, including absent responses on budget stops. Some wrote an accurate value directly under `value` instead of the requested `advance`. We preserved the failures even where a human could infer what was intended. A secondary check ignoring excess keys, citation shape and quotation length but still requiring the named fields, authority, prior delivery, anchor and correct decision gives 16 vs 12 on the API and 15 vs 10 on MCP for plain vs point. This rule cannot rescue a missing or renamed field.

On the [missing survey month](https://www.bls.gov/news.release/archives/empsit_12162025.htm), all 18 attempts returned an explicit null for October. Fifteen backed that null with the required noncollection evidence. Thirteen passed the complete job.

## Three ways the evidence can fail

### The facts are right and the conclusion is wrong

The [September 2024 FOMC statement](https://www.federalreserve.gov/newsevents/pressreleases/monetary20240918a.htm) distinguishes the adopted cut of 50 basis points from a dissenter's preference for 25. The [November statement](https://www.federalreserve.gov/newsevents/pressreleases/monetary20241107a.htm) records another adopted cut of 25. The opening requested the first cut. The follow-up requested the other two figures and the sum of the **adopted** cuts.

| Primary attempts on this task | Count |
|---|---:|
| Submitted all three values with the required evidence | 12 of 18 |
| Of those, returned 75 | 2 of 12 |
| Of those, returned 50 | 10 of 12 |

Across all 18 attempts, 14 gave 50, two gave 75 and two omitted a decision. The wrong total is consistent with adding the two follow-up numbers, or just repeating the original cut. A trace cannot establish which explanation is right. The opening answer remained in the model's history. This one problem accounts for a large share of the decision errors.

The same issue showed up in list building. In `flow-r2a/registry-api-point` the three grounded release dates include [October 21 for SQLite 3.47.0](https://www.sqlite.org/releaselog/3_47_0.html). The agent nevertheless included that release in a list ending September 30. Across the 18 roster attempts, seven listed at least one extra member, one returned no list and ten gave the requested roster. Seven passed the complete job. A missing roster contributes two omissions. These counts describe the fixed candidate set in the brief.

```sh
npm run passages:replay -- --explain flow-r1a/ballot-api-point
npm run passages:replay -- --explain flow-r2a/registry-api-point
```

### A real passage can be the wrong evidence

In `flow-clear/repair-mcp-point` the agent correctly identified Python 3.13.5. Its reference resolved to [the newer release](https://www.python.org/downloads/release/python-3135/), which does describe fixing problems in 3.13.4. The user had specifically requested the regression notice in [the original release](https://www.python.org/downloads/release/python-3134/). That passage had already appeared under a different ID. This is a violation of the requested source, even though the alternative page is credible.

In `flow-clear/revision-mcp-point` the agent found the [August 1 payroll release](https://www.bls.gov/news.release/archives/empsit_08012025.htm) and calculated the revision correctly. It cited a general comment about large revisions. The actual before-and-after figures appeared under a different ID in the same display. This is a weaker citation even if the reviewer relaxes the source requirement. Both examples are from development and excluded from the main estimates.

### The annotation can contaminate the copy

In `flow-r1a/twins-api-marked` all four quoted fields included a host-generated label. The source pages contain the words but lack the labels. These claims fail verification even though the values and decision are correct. The marked control makes this failure visible. A host that offers passage references should keep its own labels separate from the copyable text.

```sh
npm run passages:replay -- --explain flow-clear/repair-mcp-point
npm run passages:replay -- --explain flow-clear/revision-mcp-point
npm run passages:replay -- --explain flow-r1a/twins-api-marked
```

## Where the token savings went

Restricting **only the answer-length comparison** to pairs with both opening and follow-up submissions on both sides avoids rewarding an empty answer. These subsets are selected after treatment. The full comparisons include every assignment.

| Plain → point | Direct API | MCP |
|---|---:|---:|
| Pairs with both submissions on both sides | 23 | 21 |
| Answer tokens on those pairs | 5,062 → 1,756 (−65.3%) | 4,320 → 1,756 (−59.4%) |
| Total output tokens on all jobs | −33.6% | −31.0% |
| Input tokens on all jobs | +17.5% | +6.2% |
| Additional uncached input tokens | 34,737 | 46,652 |
| Model cost change | +$0.01237 | +$0.01781 |
| Search cost change including reservations | −$0.02600 | −$0.00600 |
| Combined execution cost change | −2.4% | +2.2% |
| Same usage with input caching priced out | +0.2% | −0.3% |

**Inference cost rose on both paths.** Input volume, cache reuse and service consumption changed. The API savings came from retrieval. Metering across MCP rejections gives a $0.00481 to $0.01881 increase for point, allowing each unpriced rejection to vary independently from zero to its full reservation. Holding observed token counts fixed and removing cache discounts flips both small cost differences. There is little evidence of a reliable execution saving.

The point arm added 5,226 markers covering 52,260 bytes across 48 attempts. Carrying them in later requests accounted for 95,110 bytes of history. The serialized passage entries took about 1.59 MB in total. The host measured 145 ms of indexing inside the loop and 6.9 ms of post-loop lookup across those attempts. These are local measurements. They do not include durable storage or human review. The marker counts cannot explain all changes in input tokens because the model also changed its actions.

Across both labeled conditions 80 displays lost native text to the byte limit. A replay of the same actions with unannotated displays found **zero fields** where this removed the last available copy of the required excerpt. Of 11 input admission stops across all three conditions, removing only the marker bytes would have admitted one more request, in `flow-r1b/vintage-mcp-marked`. We cannot tell whether that request would have led to a pass.

## What one number would assume

Suppose each complete job has the same value `V` in dollars, failures have zero value and review effort is identical. The decision then turns on two quantities across each set of 24 jobs.

- **API** — $0.01363 saved minus `V` for the one fewer complete job.
- **MCP** — $0.01181 extra spending and three fewer complete jobs, counting the full client holds.

Even on the API, a single additional grounded result worth more than 1.36 cents would favor ordinary copying in this sample. A sufficiently large reduction in review or repair work could change that judgment. A wrong inclusion on the roster and an answer with an extra key may also have dramatically different consequences. We did not measure reviewer time or downstream loss. The [masked pairs](../docs/passages-reproduction.md#review-outcomes-with-the-labels-hidden) provide a way to start comparing those consequences without seeing the calculated scores.

## A separate check on interpretation

After the first round exposed the rate-cut error, we wrote [eight small calculations](../src/passages/derive.ts) using the operations requested in the public briefs. We applied them offline to the values the agent actually submitted, without consulting the key or checking whether the inputs were right first. We changed only an existing decision with parseable operands, and graded the resulting copy from scratch.

Across the primary conditions, **93 of 144 attempts grounded every required field. Eighteen of those 93 still failed the decision check.** The offline calculation could run on 123 submissions. It corrected 23 decisions and spoiled none. Fourteen additional jobs then met every requirement, moving from 71 to 85 of 144. Ten gains came from the FOMC question, two from the roster and two from GDP. The rest still had other defects. All published treatment comparisons retain the original submissions.

This is an exploratory estimate for a workflow author who already knows the rule. It concentrates heavily on a single question. The study never asked the agent to discover and encode the rule itself. The next experiment I would run is to let the agent name the relevant claims and supply a small executable operation, then compare the host-computed result with an agent-written decision on fresh tasks. Include cases with the wrong inputs and distractors. A faithfully executed wrong rule can be as misleading as a faithfully resolved wrong citation.

## Earlier model check

The [separate GPT-4.1 mini block](passages-tables.md#earlier-snapshot) ran one round of the same eight tasks. It passed 9/48 jobs. On the API, plain, marked and point passed 1, 1 and 2 of 8. On MCP they passed 2, 3 and 0. The host prepared every target excerpt in 29 jobs. A model request included every excerpt in 25. Thirty-five jobs had at least one stage with unexpected or absent keys, including jobs stopped by the budget. Twelve jobs ended without two submissions. The single-opening repair recovered one complete job. The block tests adherence to this particular contract as well as research quality.

One especially useful failure occurred in `flow-old-b/revision-api-point`. **The model used the example ID from the prompt without having received a single passage ID.** Its second ID was also unissued. These were the only two unresolved IDs among the 29 submitted in this block. The host rejected both. Use an obviously non-resolvable placeholder in future examples and validate references against the session before delivery. A plausible ID in a transcript is weak evidence of retrieval.

The direct API arm spent about 610 seconds in the agent loop across 24 jobs and the MCP arm about 193 seconds. The corresponding upstream counts were 113 and 76. A single API job generated eight unpriced HTTP 400 rejections. Combined point costs were higher than plain on both paths. Live variation, contract failures and one round per task limit any inference about how the relative value of MCP changes with model capability.

## Development runs and interruptions

Two 12-attempt checks preceded the primary blocks. We clarified that the reference alone fulfills a quote request after a correct ID plus a redundant copied excerpt failed the schema. The second check had ten IDs on ten requested fields without mixed claims, but none of its four point jobs passed. Both development checks remain visible in the [tables](passages-tables.md) and excluded from the primary results.

We preserved the first three completed jobs after an OpenAI 503 interrupted the first request of the next job. We resumed that unfinished job under the original plan. A second interruption during export concerned an unpriced Exa rejection. We restored the grade and SDK export from the saved trace, counted the failed attempt, then continued with the next job. The [change log](../docs/passages-plan.md#interrupted-primary-batch) describes both. No submitted result was rerun to improve the score.

## Replication and spending

A [four-task validation](passages-tables.md#four-task-replication) in a clean checkout of `ddef2b5` used a different seed and no prior trial data. It shared the spending ledger. The four tasks and the validation suite were specified before the primary blocks. This is a repeat on public development cases, so it cannot measure generalization to unseen research.

| Format | API | MCP |
|---|---:|---:|
| Copy | 2/4 | 3/4 |
| Copy with labels | 2/4 | 1/4 |
| Prefer ID | 1/4 | 1/4 |

The validation passed 10/24. The same subset passed 10, 11 and 11 of 24 in the primary rounds. The fresh run cost **$0.584405** with no open reservations and a configured ceiling of **$3.792**. This is the [live check I would ask a maintainer to run](../docs/passages-reproduction.md#try-one-affordable-live-check). Reviewing the full archive requires no live requests.

| Work | Assignments | Settled USD | Reserved USD |
|---|---:|---:|---:|
| [Source preflight](../evidence/passages/index.json) | — | $0.018000 | $0 |
| [Initial](../evidence/passages/flow-smoke.json) and [clarified](../evidence/passages/flow-clear.json) checks | 24 | $0.442820 | $0 |
| Three primary rounds | 144 | $3.428266 | $0.021000 |
| Interrupted first model request | — | $0 | $0.021447 |
| Earlier snapshot | 48 | $1.193410 | $0.056000 |
| [Clean checkout](../evidence/passages/flow-check.json) | 24 | $0.584405 | $0 |
| **Follow-up total** | **240** | **$5.666902** | **$0.098447** |

Totals use unrounded amounts. All eleven unpriced search rejections retain their $0.007 reservations. The interrupted model call also retains its reservation. Together with the [original pilot](validation.md), the shared ledger records **$6.922054 settled** and **$7.020501 including reservations** against the $25 development limit. These are model token costs at the pinned rates and reported service charges with separately identified holds. We did not check actual invoices or credits.

The [saved evidence](../evidence/passages/index.json) supports offline grading and table reproduction. An independent reconciliation against the private recordings checked all 240 assignments, 451 submitted stage responses and 189 resolved reference selections across the five cohorts. The local MCPJam SDK exports agreed with the recorded verdicts. The compact archive contains evidence excerpts and hashes. Independent reconstruction of full displays or verification of provider receipts requires the private recordings.
