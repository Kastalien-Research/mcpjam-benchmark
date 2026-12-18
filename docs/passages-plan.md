# Passage references during research · before model trials

December 17, 2026. This is a follow-up to [the fixed-table diagnostic](../reports/references.md). Both arms of that study paid for the entire index. It established an output-token saving, with one disagreement over a citation. Here the agent must acquire, interpret and cite information in a live workspace.

## Decision

Should a search host offer short references for passages it is already displaying? Test the net effect with a real search bill and the same display ceiling. We expect references to reduce generated citation tokens, particularly for long URLs and repeated claims. Labels may consume more input than that reduction pays for. A correct value still needs an admissible source. An explicit unknown needs evidence of noncollection.

The primary comparison is the **complete point workflow against plain copying within each path**. Report strict grounded job success and all-in metered execution USD across every attempt. Also compare marked with plain to measure the burden of annotation and point with marked for the change in the response contract. A promising result needs maintained grounded completion, fewer unsupported correct answers or lower execution cost, and no consistent loss on either interface. A trade-off calls for a separate estimate of verification and repair work. Do not assign a release score.

## Treatments

- **Plain.** Use current tool output and copy the source URL and passage into each claim.
- **Marked.** Add inline labels to eligible already-delivered passages. Keep the copy requirement.
- **Point.** Apply the same labeling algorithm. Prefer a reference to a supporting passage. Permit an ordinary copy where no label suffices. Resolve each label to its original URL and text within the permitted prefix. Count actual uptake and fallbacks. Keep every trial in the assigned condition.

The feature is a host intervention. Exa's published package and the direct API stay unchanged. The reference indexer has no access to grading anchors or task answers. It uses the response, the server reply when applicable and the native display. It matches returned passages from the allowed archives with URLs in the view. It splits at sentence or paragraph boundaries, skips passages over 52 words or 520 characters, and leaves a copy fallback. A short ID binds the trial, hit digest, exchange, passage and observation. Collisions are skipped. The label and the passage must fit together. Markers consume the existing display and input budgets. Stored replies in JavaScript remain unmodified. The grader checks availability independently of the submitted claim. Tool output and the model's submissions are untrusted.

## Sample and schedule

The [eight new jobs](../src/passages/tasks.ts) have 24 factual fields and eight derived answers. They cover Python regressions and identical dates on two branches, the Node.js LTS transition, complete selection from three SQLite versions, a dissent versus adopted decisions, three GDP estimates, a payroll revision, and noncollection of one month's survey. These tasks were chosen to expose attribution errors. They share six source families and cannot estimate how often these jobs arise. The two BLS prompts identify exact archive files. Other prompts identify authorities and releases, leaving more discovery work. A preflight fetched all 18 target pages for $0.018. Each anchor occurred in its designated page. No preflight response enters the agent session.

Each assignment begins empty, authorizes up to eight service attempts and uses the [pilot host limits](protocol.md#the-common-host). The follow-up arrives after the opening submission regardless of its quality. Public instructions specify which passages to quote, with an allowance of 52 words for the longer official sentences. The scalar decision requires all underlying evidence. Report its correctness separately. Compare both workspaces and keep the access paths separate in tables.

1. Check two contrasting jobs with `smoke` on GPT-5.4 mini, 12 assignments. Review traces for setup, formatting or grading defects. Keep the pilot out of estimates. If necessary, log a correction before expanding and preserve the old results.
2. On a sound setup, run three blocks with seed `source-v1` and rounds 1, 2 and 3 on GPT-5.4 mini. Each block is split into `first` and `second` for accounting. Each half costs at most $3.792. Each job runs through the three formats on both the direct Exa API and MCP 3.5.1. Alternate paths and rotate the formats through all three positions within path. Each format receives a fresh session. Continue regardless of the direction of the result.
3. If costs and data integrity permit, repeat one block with GPT-4.1 mini using `earlier1` and `earlier2` as a separate sensitivity check. The primary estimates remain fixed. Any later feature change or replication must be labeled separately.

Stop a batch on invalid setup, entitlement, transport or metering failure. Preserve failed reservations. A rejected action, an invalid answer or a budget exhaustion in an otherwise valid session counts against success. No retries of a submitted answer. Retain all costs in the shared development ledger with $5 per batch and $25 cumulative ceilings.

## Analysis

Report both pass, gain, loss and neither for matched cells. Use the job as the unit of analysis. Repeated rounds are dependent. Show per-job variation, a leave-one-task-out range for each net comparison, a check dropping a whole source family at a time and within-arm disagreement. Do not treat fields or repeated rounds as independent sample size. Report output, input, uncached costs, search calls, elapsed time, labels offered and used, extra bytes, clipping, indexing and resolution time. Include acquisition and failed work. Execution USD covers model and search usage only. Keep host work, review time, cash invoices and repair costs distinct. No additional credit for selecting an ID. Retain the full second-stage decision even when the opening was unsupported.

## Development check before expansion

The first 12 attempts cost $0.20926 and produced six strict passes. One payroll answer returned correct references and also copied excerpts into both claims. The grader rejected the extra keys. The prompt specified copying as the default, requested a quote in the task and then offered an alternative ID. This is a plausible instruction conflict. Preserve the trial as scored. Before the main blocks, run `clear` on the same two jobs, model and order as `smoke`. Change only the point arm's format instruction. Make explicit that an ID fulfills a quote request and that only one schema may be used per field. Predict fewer mixed-format claims. Retain both unmodified copy controls and the exact same grader. Later suites use this second reference contract. Do not pool development trials with the primary comparison.

The second 12 attempts cost $0.23356 and produced five strict passes. The point arm used a single reference on all ten fields. It passed zero of four jobs. For example, the MCP payroll answer identified the correct page and computed the correct change but cited a sentence describing the magnitude of revisions without the values. The required sentence had its own ID in the same display. Both checks replayed from local records. We are freezing the clarified contract for the main blocks, including this risk of wrong selection. The two small checks cannot establish a causal effect of the clarification.

## Interrupted primary batch

After three saved jobs in `flow-r1a`, OpenAI returned HTTP 503 (server overloaded) on the **first request** of `repair-api-point`. There was no submission or completed model call in that assignment. The runner stopped. Keep the original three records, including both failures, and leave the full $0.021447 reservation in the ledger as uncertain. Resume from the interrupted assignment with the same schedule and unchanged treatment. A resume verifies the entire saved prefix, charges only the remaining jobs against the available ceiling, and records the amount held outside the completed assignments. Use this procedure only for verified service interruptions. Never rerun a completed assignment to alter the results.

The first `flow-r1b` job produced a complete trace but stopped at export. Exa returned HTTP 400 on one agent search and supplied no price. The agent continued with successful requests before reaching the input admission limit. The exporter had required a price even on a client rejection. Preserve the result, restore its exports directly from the saved trace, and start paid work at the following assignment. For this and any later 400/422 rejection with no price, keep the full request reservation as an upper bound. Show both the settled amount and the amount including reservations. This bookkeeping change leaves all prompts, service access, grades and limits unchanged. An entitlement or service outage still interrupts the batch.

## Exploratory calculation check

Round one produced three cases on the adopted-cuts task where every required field was grounded but the agent said the sum was 50. One roster attempt had the same gap between grounded inputs and the decision. This motivates a **post hoc offline** check using the original submissions. It has no effect on the trial, scores, reference comparison or paid schedule.

For all eight tasks, implement the operation specified in the public brief (for example, the two adopted cuts, excluding the dissent). Use only the submitted values under the requested keys. If there is a string decision and the necessary operands parse, recompute it regardless of whether the agent, grader or user would be confident in those operands. Otherwise retain the original. Keep every other field, delivery witness, stop and budget fixed. Report changes in both directions, including previously right decisions made wrong by bad inputs. Check the recipes on counterexamples with altered inputs. This estimates the opportunity for a workflow author with a known rule. It cannot tell us whether an agent would discover that rule, what it would cost to maintain or whether it generalizes to open-ended interpretation.

## Opening key sensitivity

After observing 14 GDP jobs with key errors in the primary comparison and a renamed date field in the earlier snapshot, we added one offline sensitivity check. When the opening requests a single claim, try putting a bare, exactly shaped claim under the requested name, or renaming a sole wrapper around such a claim. Select on shape before consulting any expected value. Do not fix field values, add witnesses from later stages, drop extra fields or repair the decision. Recheck the same evidence in the original prefix and grade the copy normally. This cannot reconstruct how the agent would have behaved under clearer instructions. Keep the original scores and the calculation diagnostic separate.
