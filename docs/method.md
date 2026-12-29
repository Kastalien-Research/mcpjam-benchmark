# Choosing a hosted search server

Compare the proportion of user goals that receive a correct, complete and supported answer by the deadline. Report quick lookups and longer research separately for each client and model. Inspect the goals where changing servers changes the outcome before recommending one.

## Freeze the comparison

| Persona | Quick lookup | Longer research |
| --- | ---: | ---: |
| Support specialist | 4 | 3 |
| Market analyst | 3 | 4 |
| Product manager | 3 | 3 |
| Budget per session | 60 seconds, 4 turns | 300 seconds, 12 turns |

One full batch schedules 20 goals × five hosted servers × one iteration, or 100 conversations. The three-goal sample schedules 15. Keep sample runs and repetitions in separate batches. Deadlines measure elapsed time from the first recorded turn's start through the final turn's end, including gaps. They do not terminate sessions.

1. Review each goal, cutoff date, reference, acceptable alternative and near miss. Save dated evidence. Check that the rubric accepts two defensible answers and rejects a plausible mistake, following [WebCode 2.0](https://exa.ai/blog/webcode-2-0). Keep the reference material private. Only the goal and cutoff go into the task prompt.
2. Use one client configuration and model with one hosted server per environment. Preserve its native schemas and responses. Check tool permissions, account tiers, versions and quotas manually. Allow search and page reading. Disable competing search, computer access, writes and delegated research agents. The plan rotates target order. Swarms can vary the actual schedule, wording and follow-ups.
3. Record the plan digest, deployment fingerprint, written approval of providers, personas, scenarios, scoring and retries, and the agreed spend limit. The runner checks the reference and fingerprint. An operator must verify the approval itself.

## Funding and failures

Confirm the sponsored conversation count per five-target goal before launch. The sample configuration assumes five. Supply the agreed count to [MCPJam](https://docs.mcpjam.com/reference/public-api) and check each receipt. A sponsorship mismatch stops launch. Session ceilings and sponsorship do not cap provider charges or guarantee a dollar budget. Reconcile actual spending separately.

Allow recovery within the turn budget. Resume an interrupted launch with the same batch, saved receipts and idempotency keys. Never replace a started attempt to improve a score. Preserve missing sessions and investigate them against the run records.

| Outcome | Treatment |
| --- | --- |
| Completed | Grade the response, including explicit abstention. |
| Timeout, error, unsupported | Count a valid start as a miss, including a required capability the server lacks. |
| Blocked | Exclude an invalid start, such as a setup failure. Document why. |
| Ungraded | Exclude unresolved evidence. Keep truncated records ungraded until complete evidence is recovered and prepared again. |
| Missing | Show the shortfall against planned sessions. No grade is inferred. |

## Grade and replay

A human reviews the shuffled, masked packets. Tool descriptions and formatting may still reveal a provider. For every check, record correctness, whether cited passages establish the claim and whether sufficient evidence appeared in the tools. Record a pointer for each supported claim. Accept equivalent sources and formats. Tool visibility is diagnostic. It cannot prove causal reliance. See [ALCE](https://aclanthology.org/2023.emnlp-main.398/).

A supported success requires all critical checks correct and supported, no abstention or material error, and an exact answer set when specified. Normalize synonyms manually and retain false positives. The scorer deduplicates items and reports precision, recall and F1 alongside exact completion, following [DeepSearchQA](https://storage.googleapis.com/deepmind-media/DeepSearchQA/DeepSearchQA_benchmark_paper.pdf). Coverage averages the share of correct, supported checks per completed answer. Audit a blinded sample of passes and failures with a second reader and adjudicate disagreements.

Document any manual telemetry or price in `accounting.json` with its basis. Missing values stay null. Divide all valid-start model and service costs by supported successes, including late successes. Incomplete pricing or zero successes suppresses the ratio. An untimed success suppresses the deadline rate. Retain the code revision, configuration, staged state, private map, evidence, accounting and completed reviews for offline rescoring.

## Compare matched outcomes

The scorer pairs goals with known deadline outcomes on both sides. Ties include shared hits and shared misses. With at least two pairs it computes a 95% percentile interval from 10,000 seeded resamples of paired differences. Ten goals per track, one attempt per cell and multiple comparisons limit inference. An interval spanning zero cannot establish equivalence.

For research answers passing the support checks, copy `report/preference-template.json` before rescoring. Compare masked answers in both orders. Record left, right or tie with a reason grounded in the edits needed to use the brief. Have a second reviewer resolve order reversals. Tally preferences manually with pair counts, separately from deadline scores. Report observable trace failures without assigning blame to an underlying API absent independent evidence.
