# What does each search server change for its own users?

This pilot evaluates the search and page-reading tools of four published stdio packages. The comparison within each service uses one account, the same model, prompts, public sources, rules, budgets and grading code. The direct path can write JavaScript against that provider's documented HTTP endpoints. The MCP path gets the package's native schemas and text replies, plus the same persistent JavaScript workspace for its own replies. No raw API fallback is available through MCP.

The outcome of interest is the difference in completed, supported jobs and their resource use. Report all four paired outcomes, failures included. Investigate gains and losses at the service response, MCP reply, host display, claim and final decision. A model mistake on both paths may explain absolute difficulty without telling us which interface to prefer. Differences between live paths can also come from different queries, timing and stochastic model behavior. Repeat outcomes before attributing a mechanism to a server.

## Protocol fixed before the first agent trial

The [paired schedule](../src/services/study.ts) uses gpt-5.4-mini-2026-03-17 with the existing Responses runner. Each task has an opening and a hidden follow-up in one isolated workspace. The existing [field definitions](../src/passages/tasks.ts) and [plain-copy grader](../src/passages/grade.ts) carry over from the Exa development study. Every required value or explicit unknown must have the right authority and supporting passage (at most 52 words after normalization) visible with its URL by the relevant submission. Both responses, their keys and the derived decision must pass within budget. Grade only the first response at each stage. Preserve support, decision, structure and cost separately.

| Cohort | Test | What it exposes |
|---|---|---|
| Pilot, excluded | Two Python branches with identical release dates and different installer notices | Check source binding, response shapes, billing and hidden follow-ups on every path |
| Releases | Node.js status transition | Make a domain control discoverable and transmit the constraint across tool and service boundaries |
| Releases | Python regression and subsequent repair | Follow a new requirement back to the old page and across versions |
| Audits | SQLite releases before a cutoff | Verify a closed candidate list and distinguish false inclusion and omission |
| Audits | September and November survey comparison | Substantiate noncollection in the intervening month |
| Clean check, separate | Node.js and the survey gap | Verify a short rerun from a clean install under another seed |

The Node.js brief adds one process requirement. Before answering the opening, complete a successful native web search restricted to nodejs.org. Every upstream web search in this job must specify that domain alone. A query operator alone cannot satisfy it. We inspect the actual outgoing body on both paths, and separately check for returned URLs outside the requested domain. A denied local call never reached the search service. Page reads do not satisfy the search requirement. Other jobs allow direct reads when the agent can identify the page.

The four substantive jobs reuse public development material from four different authorities. This choice keeps the grader fixed across providers. It also means these jobs cannot estimate performance on unseen work. The developer question is whether a difference can be localized well enough to investigate in a rerun. No cross-service ranking or claim about a population of users follows from this task mix.

## Order and gates

1. Exercise both paths offline, verify native requests and the ledger, and run a limited live search and page-read probe with disposable loopback keys. Inspect the same returned receipt before formatting, after the package and at the display. The probe has no model calls and is excluded from the agent outcomes.
2. Run one eight-assignment pilot. Inspect all four pairs. Pause for any transport, grounding, price or schema fault. Preserve valid failures. Separate development runs and record any corrections before proceeding.
3. Run releases and audits as separate 16-assignment batches. Interleave providers and tasks deterministically from the seed. Adjacent jobs use opposite paths, with the first path reversed for the second round. Review the first round before expanding. Attempt three rounds if the traces and budget allow, including ties and losses. Repeats measure within-task variability. Keep the four distinct tasks as the units of generalization.
4. Repeat the two check jobs on all eight paths from a clean installation. This replication is separate from the primary blocks. Record any interruptions and all reserved spend. Do not repeat a completed assignment to improve its grade.

### Limits and prices

The [shared ledger](../src/budget.ts) started this study at $7.020501 including unresolved reservations. Check the remaining $25 development allowance before each batch. No batch exceeds $5. Every assignment permits 8 upstream attempts, 24 model turns, 24 actions, 64,000 input and 12,000 output tokens and 180 seconds in the agent loop. The same conservative token admission rule and 12,288-byte per-action display budget apply to both paths. Startup is recorded separately. JS can inspect original results after display clipping. API notes and tool schemas consume input on each turn. No observation or prior conversation is shared between agents.

| Package | Search / page-read scope | Accounting basis per operation |
|---|---|---|
| exa-mcp-server 3.5.1 | [Search](https://exa.ai/docs/reference/search), advanced search, [contents](https://exa.ai/docs/reference/get-contents) | Prefer provider-reported dollar cost. Reserve at most $0.007 for a standard search, $0.004 for lite or instant and $0.001 per page and text or highlights format under the [pilot rates](https://exa.ai/pricing). |
| firecrawl-mcp 3.43.0 | [Search](https://docs.firecrawl.dev/api-reference/endpoint/search) and [scrape](https://docs.firecrawl.dev/api-reference/endpoint/scrape) | [Two credits per ten web results](https://docs.firecrawl.dev/features/search), one per standard page. Use returned credit counts when available. Convert at the [Hobby extra-credit reference](https://www.firecrawl.dev/pricing) of $5 per 1,000 credits. |
| tavily-mcp 0.2.22 | [Search](https://docs.tavily.com/documentation/api-reference/endpoint/search) and [extract](https://docs.tavily.com/documentation/api-reference/endpoint/extract) | [One basic or two advanced credits](https://docs.tavily.com/documentation/api-credits) per search or extraction batch of up to three pages. Use $0.008 per credit, the pay-as-you-go reference. Without usage counts, estimates can overstate a failed extraction. |
| @perplexity-ai/mcp-server 1.5.0 | [Search](https://docs.perplexity.ai/api-reference/search-post) and [context](https://docs.perplexity.ai/api-reference/context-post) | [Standard request $0.005, fast $0.001, context $0.001 per fetched URL](https://docs.perplexity.ai/docs/getting-started/pricing). No scoring criteria. Prefer reported cost. |

References are for comparability. Invoices, prepaid balances, fixed fees, reviewer effort and losses after delivery remain unmeasured. See the [admission policy](../src/services/meter.ts) for supported fields. One query, up to ten web hits, or up to three ordinary archive pages per operation. Exclude deep research, generated answers, browser actions, premium sources and paid format extensions. Firecrawl can add Alexandria discovery to search. Only the web hits can support a claim. Any retry by a package is a new metered attempt.

### Attribution boundaries

All four packages are pinned npm releases. Tavily had a newer local checkout than its available package. The [transport adapter](../src/live/local-only.cjs) forwards its hardcoded Axios POSTs to the local meter. Other packages use their API URL setting. These are trusted pinned programs with loopback-only ordinary sockets and local nonce credentials. The parent removes the local credential, supplies real authentication, and forwards the admitted JSON body. It standardizes request headers. The host offers only the search and page tools, and displays MCP text blocks. It does not expose unrelated products or use structured content as a fallback. Findings describe these versions, selected tools, host and request policy.

Archive hashes and short witnesses are sufficient to replay the grades. Proving every absence, reconstructing complete private displays or verifying all receipts requires the private recordings. A task-level difference is a reason for investigation. A package-specific information loss requires checking the same returned observation on both sides of the formatter.

## Pilot review before the main blocks

All eight preflight operations returned the designated date and its URL through the same underlying result, server reply and displayed action. The check used $0.045 at the reference rates.

The pilot used $0.283652 including $0.016 held against two HTTP 400 responses from Tavily. Two of eight jobs passed. Three ended at conservative input admission, two returned quotes above the word limit, and one returned correct values without displaying the corresponding URLs and text together. Each of the eight recordings replayed through the local Inspector export.

The grader recognized asterisk emphasis but treated paired underscores around words as content. Firecrawl returned Markdown using the second style. We kept the pilot at its original revision and added the same paired-underscore normalization to all main and check paths before those calls. Embedded underscores in names and tokens survive. A private replay of all eight recordings under that single change recognized two more service passages per Firecrawl path and two more visible fields on MCP. It changed zero supported fields and zero job outcomes. No other pilot path changed. Appearance on the service side still cannot rescue a missing display or submission.

Keep the original admission and quote budgets. Show when they bind. Do not treat their impact as evidence that the backend failed. Freeze the workloads and evaluation settings for the main blocks.

## Local admission correction after the first releases batch

In `sv-releases-r1/firecrawl-runtime-mcp`, the runner denied the server's valid web request with `highlights: true`. The [Firecrawl search documentation](https://docs.firecrawl.dev/features/search) and pinned schema describe this as a standard setting. We added the switch to the shared policy on both paths. The other 14 assignments in that batch were unaffected by this defect. This was the only local denial in that batch.

Before the replacement, we designated both members of that pair as affected, kept their original grades, costs and traces separately, and scheduled the same two jobs in their original order with the original seed in the filter batch. The original API run passed and the MCP run failed. The MCP agent also supplied extra fields and hit the input limit. Removing the denial alone cannot establish that it would have passed. Keep the replacement whether it helps or hurts.

### Second admission check

The repeat, `sv-filter-r1`, exposed a second host policy defect. The pinned server recommends the developer category on programming searches. The runner denied that category on two opening attempts. Both paths failed for this pair. We retained it with the original pair as a separate diagnostic cohort. Firecrawl's [search reference](https://docs.firecrawl.dev/api-reference/endpoint/search) includes its own category indexes in the ordinary Instant lane. We audited the provider options, admitted these categories at the same price on both paths, kept paid extras blocked, and tested the revised rule on the saved requests. No prompt, task, model or published package changed. The category and highlights options are available on the HTTP path, although the compact API guide does not enumerate them. This guidance asymmetry is part of the host configuration.

Before another trial, we specified one final pair for that slot, `sv-filter-fixed`. Retain it regardless of outcome and flag any further restriction explicitly. Include all four affected assignments in spending. Never merge their outcomes with the main comparison.

## Input admission diagnostic, specified after round one

The first round had several jobs stop before sending an action result. The byte-based forecast protects the spending limit but may reject requests that would fit. After the primary blocks, reconstruct the first denied request of **every** main assignment ending at input admission. Use the [input count endpoint](https://developers.openai.com/api/docs/guides/token-counting) with the same pinned model, messages, tools, instructions and reasoning setting. This operation counts tokens without sampling an answer or running any tools. It cannot change a grade.

Use the last admitted call of the first main assignment in archive order for each provider and path as eight controls. Match its request hash and compare the returned count with logged usage. Report any discrepancy. Count denied requests separately as fitting, exceeding the limit, or ambiguous if within the largest absolute control error of the boundary. This tests the next turn only. A further tool call might still have exhausted the budget or produced a wrong answer.

Keep this accounting separate. The count response does not supply a price. Hold the full forecast at the regular uncached model input rate in the shared ledger as an allowance, without representing it as an invoice. Keep failed calls reserved. No transcript, live query, credential or full response is included in the public count summary.

## Exploratory check of material beyond the requested answer

After seeing both text and structured replies in round two, we chose an offline diagnostic for the main MCP recordings. Pair each successful upstream search or page result from an eligible archive with the reply to that very call. For each document with at least 60 words in its longest text section, check 12 consecutive normalized words at its beginning, middle and end. Test the URL and excerpt together in the MCP text, optional structured content and first host display, before any later workspace action. Also check every requested anchor present in those upstream documents using the grading rule. Preserve counts for each occurrence, including repeated reads.

These are probes of literal recoverability. A common passage may occur elsewhere in a multi-document reply, and a host can recover text outside the initial display through JavaScript. A missing window may reflect a useful transformation. A retained window need never have been useful. These counts describe the sampled responses and give no extra credit, impose no penalty and make no prediction about a future model.

The first diagnostic pass found one apparent missing Tavily window in `sv-releases-r1/tavily-repair-mcp`. The entire 10,224-character source section occurred verbatim in the reply. It ended midway through a Markdown link, which the normalizer closed using a later result. For window checks only, also accept the entire original section present verbatim or JSON-escaped. No task grades or target matching rules changed.

## URL placement in API output

The three Perplexity API survey attempts returned large pages without visible URLs. As an exploratory test, select main API actions with one successful upstream request, a subsequent model turn, and exactly the display produced by serializing the full JSON response and applying the host cap. The displayed prefix establishes eligibility. A clipped prefix alone cannot prove what code ran past that boundary. Retain every eligible action across providers, including those that would not be clipped.

Move existing URL, sourceURL and metadata fields to the front of each object. Check parsed equality and identical UTF-8 length. Reapply the same cap and count the task's URL and target matches within the same action before and after. Include gains and losses. No change is made to the preceding transcript or any grade. This test addresses presentation and cannot tell us what an agent would do with a different display.

## One additional model turn, separate from the published attempts

The count diagnostic matched the model receipts on all eight controls. All 17 denied requests would have fit, with 13,925 to 36,943 cumulative input tokens to spare after the proposed call. The 96 main attempts and 16 clean check attempts are now closed. The runner stopped 12 MCP attempts and five API attempts early. The difference of seven is also the main pass difference. That coincidence motivates a separate intervention.

Before generating any extra answers, fix the sample to the entire set of 17 primary stops. Submit exactly the denied request with the original tools, follow-up boundary, instructions, response limit and model. Verify the request hash against its earlier measurement and its input receipt against the token count. The maximum extra reservation is $0.821585 at the original prices. Charge every request. No new retrievals, tool execution, nudges, substitutions, repeated completed answers or additional turns are allowed. Preserve any request for more tools as an unfinished job.

A recovery requires a final answer with the frozen opening submission, both original evidence deadlines, correct procedure, the same grading rules, and cumulative usage including the new turn within the original limits. Sum recorded active time across the two segments. This omits the delay between runs and time for the separate count audit. Report immediate recoveries, failures and unfinished jobs by path, plus the implied pass counts under this single change. This conditional experiment cannot estimate a full rerun with a different admission policy.
