# Does the Firecrawl gap survive a check of actual token usage?

**The earlier 50% API versus 8.3% MCP result did not repeat.** On eight fresh questions run in both orders, Firecrawl delivered 6 fully supported completions through the API and 9 through MCP. Two of those MCP passes depended on the input measurement fix. Both were on the same Python question. Leave Python out and the result is 6–6. These data support changing the runner and qualifying the original comparison. They give little reason to predict which path would win on the next research workload.

[Inspect the paired attempts offline](measured.html) · [Generated tables](measured-tables.md) · [Trial CSV](measured.csv) · [Frozen plan](../docs/measured-plan.md) · [Study log](../docs/measured-deviations.md) · [Reproduce](../docs/measured-reproduction.md)

## What changed in the comparison?

Each path had to answer an opening and an unseen follow-up on its first submission. The three required facts needed the correct values and timely citations to specific sources. The decision, exact output shape and any requested search procedure also had to pass. We fixed two things. We measured the actual request when the old byte estimate would deny it. We accepted a literal contiguous copy when surrounding Markdown disrupted the match, still requiring the URL and excerpt together in a source, in server text when applicable, and in a timely display.

| Firecrawl comparison | Pairs | API | MCP | What it tells us |
|---|---:|---:|---:|---|
| Earlier four questions, published scores | 12 | 6 | 1 | Original observation |
| Earlier stopped jobs given one more turn | 12 | 6 | 4 | Three premature stops cost a pass |
| Same four questions, new live runs | 12 | 6 | 5 | Separate control, with fresh sampling |
| Fresh questions, replay of the two old rules | 16 | 6 | 7 | Identical histories up to the old stop |
| **Fresh questions, live rules** | **16** | **6** | **9** | **Primary Firecrawl comparison** |

On the new control histories, the old two rules would yield 5 API and 3 MCP. Counting threatened requests gained two MCP passes. Literal matching gained one API pass. Excluding both control pairs with interruptions leaves 4 API and 3 MCP passes in 10 pairs. A different live sample can change both the model's strategy and service responses. Only comparisons on the same histories isolate what these rules did. The replays hold handling of tool errors fixed.

### What those 16 Firecrawl pairs contain

Four pairs passed on both paths. Five passed only on MCP, two only on the API and five on neither. Grouping the questions shows why a single number is fragile.

| Family | API passes out of 4 | MCP passes out of 4 | What stood out |
|---|---:|---:|---|
| Node.js | 2 | 0 | Both genuine MCP input stops followed noncompliant opening answers. More tokens alone could not turn them into passes. |
| Python | 0 | 3 | One 3.9 gain and both 3.12 gains. Both 3.12 gains required several measured turns. |
| SQLite | 3 | 4 | One incorrect cutoff despite all three supported dates. |
| BLS | 1 | 2 | One interrupted MCP attempt resumed. Both paths lost the employment question twice to box formatting. |

Omitting any one family gives an MCP advantage between zero and five passes in the remaining 12 pairs. Omitting the one interrupted fresh Firecrawl pair leaves **6 API versus 8 MCP** in 15 pairs. Counting that interrupted attempt as an MCP failure instead gives 6 versus 8 in 16. The interrupted fresh attempt ended before any submission, after a page request failed near the host timeout.

The two paths were close in total supported fields, **40/48 API and 39/48 MCP**. The MCP agent assembled all three fields in 11 jobs, the API agent in 10. Each then lost one job on the decision. The API lost three more solely to extra output keys, MCP one. Ignoring only those key failures would give 9 versus 10. Keeping the strict and claim-level results together distinguishes the reliability of a single fact from the reliability of the whole deliverable.

Firecrawl MCP used **544,183 cumulative input tokens** across the fresh jobs, about 70% more than the API's 320,578. The API made 58 upstream requests and MCP made 50. Agent and retrieval costs under the study's rates were $0.531 API and $0.473 MCP before separate count allowances and interruption overhead. MCP alone generated a $0.646 count allowance here. These allowances are conservative reservations. They leave the all-in cost comparison uncertain.

## All four services on fresh questions

Every service faced eight new questions twice with the order reversed, for 16 pairs each on one model snapshot. The repeats share prompts, source pages and scoring rules. They are useful for measuring consistency and cannot substitute for independent questions. The last column shows the range of **MCP minus API passes** after omitting one of the four families, leaving 12 pairs.

| Service | API | MCP | Both | API only | MCP only | Neither | Omit one family |
|---|---:|---:|---:|---:|---:|---:|---:|
| Exa | 9 | 9 | 6 | 3 | 3 | 4 | −2 to +2 |
| Firecrawl | 6 | 9 | 4 | 2 | 5 | 5 | 0 to +5 |
| Perplexity | 11 | 6 | 6 | 5 | 0 | 5 | −4 to −3 |
| Tavily | 6 | 7 | 3 | 3 | 4 | 6 | 0 to +2 |
| **Total** | **32** | **31** | **19** | **13** | **12** | **20** | |

The one-pass difference across all services conceals **25 pairs with opposite verdicts**. Perplexity showed the most consistent API advantage here. Its two paths supported almost the same number of individual fields, 39 versus 38, even though only the API completed five pairs. Exa tied on totals with six disagreements. Tavily's MCP path lacked eight of the 48 required fields in the upstream responses it obtained. That measures what its chosen requests retrieved.

The API completed 17 jobs in round one and 15 in round two. MCP completed 15 and 16. Looking separately at within-pair order, API passed 17/32 when first and 15/32 when second. MCP passed 16/32 when first and 15/32 when second. These small, purposive comparisons do not establish equivalence, a general ranking, or a pure effect of the protocol.

### Separating two changes to the host

| Rules applied to the same fresh attempts | API out of 64 | MCP out of 64 |
|---|---:|---:|
| Previous forecast and citation matcher | 29 | 26 |
| Measure threatened inputs only | 31 | 31 |
| Verify literal copies only | 30 | 26 |
| **Both changes, as run** | **32** | **31** |

The old forecast would have stopped four API jobs and 15 MCP jobs. All 19 could take at least one more turn. Of 28 measured requests, 26 ran with exactly the predicted token count and two were correctly refused. The 26 extra generations and eight further service calls added **$0.158** of workload under the fixed pricing model. They produced seven extra passes. The count endpoint carried **$1.059** of separate unresolved allowances on these 128 attempts. An eighth pass came from the citation fix on Tavily's API. The fallback rescued ten API claims and two MCP claims overall.

### What reached the model

| Path | Required fields | In service results | In MCP text | Received by model | Correctly supported in answer |
|---|---:|---:|---:|---:|---:|
| API | 192 | 190 | — | 175 | 159 |
| MCP | 192 | 183 | 183 | 178 | 151 |

For these targets we saw **no loss between the underlying hit and the MCP text**. Five of the returned fields lacked a timely model-visible passage and URL. Another 27 that did reach the model went unsupported in its answer. The corresponding API losses were 15 and 16. Availability is evaluated against the specified anchors and deadlines. These figures do not cover unanticipated information outside the target fields. The [reply audit](measured-fidelity.csv) also samples other parts of long hits. On the fresh MCP path, the text retained the URL and target in all 272 matching hit-level checks and the URL and sampled words in all 648 other checks. The immediate host display held both in 558 of the latter. These repeated observations can concern the same document. In [89 eligible raw API displays](measured-url-order.csv), moving existing URL fields to the front made 17 more target occurrences visible across 12 Perplexity displays. None were lost. That offline change provides no evidence of additional completed jobs.

### How fragile is the grader?

These are separate post hoc diagnostics. None modifies the scores above.

- **Page decoration.** On the employment question, one of 16 attempts passed. BLS puts a vertical bar on both sides of a line break inside a boxed paragraph. The agent frequently omitted those bars while copying the words verbatim. Requiring the complete quote in the source, MCP text where applicable, and display after treating paired borders as whitespace yields **12/16**, six per path. Across all fresh tasks this single adjustment would give **37/64 on each path**. The [October audit](measured-sensitivity.csv) also checks an alternate explicit noncollection clause in the original survey control.
- **Interpretation.** Nine fresh attempts supported all three facts but failed the exact decision check. Computing the decision from the agent's own submitted values would recover eight strict passes, four per path, with none lost. A version string prefixed with `v` on the other attempt violated the exact answer rule and that job also had incorrect opening keys. An exact decision failure can reflect representation or substantive reasoning.
- **Output shape.** Five API and two MCP failures had only incorrect top-level keys. Overlooking just these failures would move the scores to 37 API and 33 MCP. That would change the consumer contract. It is appropriate to report how often a consumer would have to repair the object.

## How the host affected a real answer

The [Python 3.12 question](../src/passages/fresh.ts) asked for a security release, the last version with installers, the dates and the elapsed days. On `ma-python312-1/firecrawl-python312-mcp` the model found the evidence and answered **184 days**. It would have stopped three turns earlier under the old rule.

| Turn | Input already used | Forecast for next turn | Measured and confirmed | Remaining after the turn |
|---|---:|---:|---:|---:|
| 5 | 23,047 | 45,389 | 10,227 | 30,726 |
| 6 | 33,274 | 57,317 | 13,290 | 17,436 |
| 7 | 46,564 | 70,465 | 17,225 | **211** |

The first forecast would have put the job at 68,436 input tokens. Actual usage after that turn was 33,274. Measurement let it keep going and finish at 63,789. The budget stayed at 64,000, including cached input. Conversely, the next request on `ma-node22-1/firecrawl-node22-mcp` would have exceeded the same cap by 1,816 even after measuring it. The runner refused that request. [Inspect the count receipts](measured-admission.csv).

There is a second, independent failure in this pair. Both Firecrawl API attempts returned just the Markdown from the final scrape. The model supplied the right April 8 quote and URL, but that display lacked the URL. The grader requires the source and passage in the same result. On both MCP attempts the displayed result retained both. The API also computed 183 days twice. Relaxing the URL rule alone would therefore recover neither answer. The API could have returned the metadata too. The evidence records what the agent chose to display.

## What the agent did once it had evidence

On the first Python 3.9 comparison, Firecrawl MCP supported all three claims, including the May 17 and September 6 release dates. It gave 111 days. Perplexity MCP gave 105 on the same dates. Both had enough information to compute 112. Firecrawl MCP got it right in the second round. The Firecrawl API got 112 twice, with insufficient citation support both times.

On the first SQLite 3.49 comparison, the Firecrawl API cited all three correct dates. It included the February 18 release in a list with a February 17 cutoff. The MCP answer excluded it. Both Exa paths later made the same inclusion error as the Firecrawl API. This is observable after retrieval and citation both succeed.

The Node.js 22 second round illustrates a different ambiguity. Firecrawl MCP identified the right release, status, codename and sources, but put the values and evidence in different fields and nested the second answer under the version number. The grader could bind **zero of the three requested fields**. A consumer expecting the requested object would have to repair the answer. A reader inspecting the response could still recover its substance. Expand the submitted answers in the [interactive comparison](measured.html) to see examples.

## A server behavior we could reproduce

On the second Firecrawl control the model requested both `research` and `developer`. The tool listed both options. The category description singled out a restriction on `gov`, while the pinned implementation also forbids combining `developer` with another category. It returned a specific invalid-parameters error before touching the search service. The runner treated the exception as a transport failure.

After [fixing this boundary](../docs/measured-deviations.md), we restored the same paid model turn and its elapsed time. The agent read the rejection, retried with `developer` alone, inspected three pages and passed within budget. Both channels passed this pair. The host should return actionable validation errors to the model. The server could state category incompatibilities alongside the choices.

## Rechecking the earlier study

We reprocessed all 124 earlier recordings separately and kept the old grades. On the 96 main assignments, verifying literal copies rescued **11 claims**. Six were Firecrawl API claims, one was a Firecrawl MCP claim and four were Tavily API claims. Only one additional job passed, `sv-releases-r1/tavily-runtime-api`. That moves the earlier 48-pair totals from 24 API and 17 MCP to **25 API and 17 MCP** under this single change. The affected Firecrawl pair still stays outside the earlier comparison. See [all changed fields](services-literal.csv).

Firecrawl's original **6 versus 1** therefore survives the literal-copy fix alone. In the [earlier one-turn experiment](services.md), resuming each premature stop for a single model turn brought that to **6 versus 4**. That experiment could not capture jobs needing more than one additional turn. The present study checks every threatened request. Its same-history replay is distinct from the earlier one-turn extension and from differences between independent live samples.

## Scope, validation and spending

We ran 20 scheduled blocks. The 128 fresh assignments, 24 original-question controls and four excluded pilot assignments each used GPT-5.4 mini (`2026-03-17`), the [same pinned packages](../package.json) and the [original limits](../docs/measured-plan.md). This comparison is specific to one host, model, set of tool descriptions, compact API guides and display policy. The agent could program against HTTP in one workspace or inspect native server replies in the other. The questions test state verification and decisions on public pages. They do not represent open-ended research or establish how a future model would use other information.

Across the entire run, 35 admitted counts matched actual input usage exactly and three requests exceeded the cap. Two local denials followed the declared limits. A Tavily MCP search requested `fast` instead of the permitted `basic` or `advanced` on the second Python 3.12 task. Its paired API attempt also failed. A Firecrawl MCP control requested disallowed `scrapeOptions` and recovered. Two Exa HTTP 400 responses remained in the sample. The [log](../docs/measured-deviations.md) distinguishes two transport interruptions from the restored Firecrawl validation error.

| Ledger component | USD |
|---|---:|
| 128 fresh attempts including their allowances | 4.627237 |
| 24 original-question controls including their allowances | 1.193502 |
| Four excluded pilot attempts | 0.116507 |
| Interrupted work outside completed jobs | 0.007603 |
| **New total** | **5.944849** |

Of that total, **$4.451441** was settled under our price model, including estimates. **$1.493408** remained reserved, including $1.474408 in input-count allowances, $0.014 in service reservations and $0.005 for the interrupted page request. The ledger tracks exposure. Actual charges may differ. The cumulative ledger moved from $11.440337 to $17.385186 against $25. The four-attempt pilot cost about 12 cents in this run. Its launch ceiling is $1.328.

All 156 completed recordings passed [private playback](measured-playback.csv) against the pinned packages, covering 765 model requests, 38 input measurements, 496 upstream requests and 248 MCP replies, including the tagged validation error. We reused responses locally and restored only the clock suffix on two otherwise identical Exa HTTP 400 messages. Original latency is not reproduced. The [free public replay](../docs/measured-reproduction.md) verifies compact evidence, decisions, charges and Inspector verdicts. The full upstream pages and original model conversations remain private.

## What to test next

Keep measuring before denial. Before paying for more repeats, use a blinded review of the same submitted answers to settle which formatting failures force a consumer to reverify a claim. Include the box-border examples, misplaced keys and correct quotations whose URLs were visible only in another result. Freeze those judgments on separate examples, then test new authorities. The risk is that a mechanical citation rule costs more passes than the interface difference we are trying to measure.
