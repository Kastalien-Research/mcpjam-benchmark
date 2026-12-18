# Reproducing the passage experiment

[Findings](../reports/passages.md) · [Plan and changes](passages-plan.md) · [Tables](../reports/passages-tables.md) · [Assignment data](../reports/passages.csv)

## Did the agent receive a prepared display?

Run `npm run passages:replay -- --delivery` to count evidence available in an actual model request, by cohort and path. The original CSV and tables use `visible` for evidence in a formatted display. A budget stop after a tool action can prevent the last display from entering any model request. The delivery audit excludes every action from the final turn, including parallel tool calls. Earlier turns are preserved in full on the next request. See the [corrected counts](../reports/passages.md#delivery-correction-from-the-four-service-pilot).

## Inspect the recorded work for free

Use Git, npm and Node.js 24.12 or newer. From the repository root, install the pinned dependencies. The replay uses files only. The test suite also starts the pinned Exa package with a loopback fixture. No cloud credentials are needed for either step.

```sh
npm ci --ignore-scripts
npm run verify
npm run passages:replay -- --explain flow-r1a/ballot-api-point
npm run passages:replay -- --example flow-r1a/ballot-api-point
node src/passages/replay.ts --csv > reproduced.csv
node src/passages/replay.ts --tables > reproduced.md
cmp reports/passages.csv reproduced.csv
cmp reports/passages-tables.md reproduced.md
```

`--explain` prints the two requests, submissions, delivered passages, missing support and decision. `--example` gives the underlying compact record and grade. The first command above using `--explain` shows why checking every individual citation still leaves a decision to audit. The first pilot has its [own commands](reproduction.md).

The [archive index](../evidence/passages/index.json) covers assignments and an optional source check. The replay verifies the schedule, batch checksums, unique traces, service and display boundaries, passage identifiers and witnesses, stage-specific verdicts and charge calculations. It rebuilds the tables from individual outcomes. Full upstream requests, pages, code, unabridged displays and local Inspector exports stay private. Only the original local run can rematch evidence against those full objects, reconstruct each model input and regenerate the SDK export. A digest supports change detection against a trusted copy. It cannot independently authenticate a provider, certify the original receipt or establish a fact about today's web.

## Review outcomes with the labels hidden

The offline review command creates eight matched pairs in an ignored directory. The seed for order and side assignment is private and random by default. Each condition appears first four times. Use a fresh label on each invocation.

```sh
npm run passages:review -- --within mcp --round 2 --label review-one
```

Open `.local/reviews/review-one/A/01.json` and the matching file under `B`. Choose the result you would act on given the request. Record A, B, indifferent or insufficient information and a short reason in `choices.csv` before opening `private-key.json`. For a comparison of access paths at one format use `--within plain`, `--within marked` or `--within point`. For plain vs point on the same path use `--within api` or `--within mcp`. Select one of the three primary rounds.

The files project the requested fields, submitted decisions and available URL and quote pairs. They resolve selected IDs, retain unsupported copies and omit extra keys. They hide explicit treatment names, scores, costs, private evidence and expected answers. Output style or an accidentally copied label may still suggest a condition. Treat all retrieved text as untrusted data. For an independent timing study, assign opposite sides to different reviewers for a task and record active checking and repair time separately. These public development tasks are useful for trying the procedure. Reserve fresh tasks to validate any weights. No human judgments or timing data enter this report.

## Try one affordable live check

First inspect the budget without fetching secrets or making a model or search call.

```sh
npm run passages -- plan small --seed fresh-flow
```

The four jobs concern the Python regression, a missing survey month, the two adopted decisions and an exhaustive SQLite roster. Each runs through the two paths and three treatments. All 24 attempts together are limited to **$3.792** at the [configured rates](reproduction.md#accounting-and-interruptions). This is a validation run. It cannot reproduce the three-round comparison by itself.

For the following **paid** command, provide `OPENAI_API_KEY` and `EXA_API_KEY` through the process environment, or append `--gcp-project YOUR_PROJECT_ID` with Application Default Credentials as described in [credentials](reproduction.md#credentials). The default Secret Manager version is `1`. Keep the same account on both paths. Run a single batch at a time in one checkout with one `runs/spend.jsonl` ledger. Use a fresh label for a new batch.

```sh
npm run passages -- run small --seed fresh-flow --label my-check
npm run passages:replay -- --local my-check
npm run passages:replay -- --local my-check --explain my-check/repair-mcp-point
```

The two replay commands are offline. For a lower ceiling, `clear` costs at most $1.896 for the two development jobs and the current reference contract. `smoke` retains the original contract for reproducing the development check.

## Repeat the larger comparison

Use the same [host](protocol.md#the-common-host) and [API and MCP paths](protocol.md#live-exa-comparison). Both have a private JavaScript workspace. Only the direct condition has the service bridge. The MCP condition uses the published search, advanced search and fetch tools. This experiment limits direct page reads to [six official archives](../src/passages/sources.ts). A search can still return other sites. The model budget covers the opening and its follow-up together. The host uses a conservative byte-based admission check before each request. A job can run out of room well before 64,000 reported input tokens.

| Purpose | Suite | Round | Jobs per batch | Ceiling per batch |
|---|---|---|---:|---:|
| Current snapshot | `first`, `second` | 1, 2, 3 | 24 | $3.792 |
| Earlier snapshot | `earlier1`, `earlier2` | 1 separately | 24 | $2.4192 |
| Validation | `small` | 1 with seed `fresh-flow` | 24 | $3.792 |

Use seed `source-v1` for the main and earlier blocks. It fixes the assignment order and split. It cannot freeze search results or model outputs. Run both halves of each round in order. Example for round one follows. Plan, run and inspect each batch before proceeding. The two `run` lines incur usage.

```sh
npm run passages -- plan first --round 1 --seed source-v1
npm run passages -- run first --round 1 --seed source-v1 --label repeat-1a
npm run passages:replay -- --local repeat-1a
npm run passages -- plan second --round 1 --seed source-v1
npm run passages -- run second --round 1 --seed source-v1 --label repeat-1b
npm run passages:replay -- --local repeat-1a repeat-1b --tables
```

Use distinct labels for rounds two and three and adjust `--round`. The two earlier halves use the first round order. Keep each analysis to its intended cohort. The $5 batch and $25 cumulative limits apply to the whole working ledger. The runner checks the next ceiling against past cost and open reservations. The ceilings of all possible batches together exceed the cumulative limit. Only actual settlements release unused capacity.

An optional source check with `npm run passages:probe -- run --label check-pages` uses Exa alone and costs at most $0.018. It requests all 18 URLs in groups of three. To make a separate compact archive, run `npm run passages:replay -- --archive --dir .local/check-evidence --probe check-pages repeat-1a repeat-1b`. Omit `--probe check-pages` if no check was run. Archiving requires a new directory, verifies the private traces and, if supplied, rematches each grading anchor against the first 7,500 characters of the corresponding preflight result. Use `--dir .local/check-evidence` to replay it. Review any new archive for sensitive or unwanted material before sharing.

## Interruptions and accounting

A complete or budget-exhausted job counts once. A rejected tool action consumes resources. A blocked gateway attempt costs zero. An upstream HTTP 400 or 422 response without a price retains its full reservation. A transport or setup failure stops the batch. Do not score such a failure as an unsuccessful research outcome. Inspect the job, ledger and credentials before resuming. Keep incomplete work and outstanding reservations.

For a confirmed provider interruption, keep the same directory, label, treatment, seed and round. A resume may make paid calls. It verifies every completed job and refuses a gap, a different plan, a completed batch, a changed export or insufficient headroom. It starts the first unfinished job in a fresh workspace. For example, after a confirmed 503 on `repeat-1a`, use the following command.

```sh
npm run passages -- resume first --round 1 --seed source-v1 --label repeat-1a --interruption openai-503
```

Other causes are `service-5xx`, `rate-limit` and `transport`. The special `export` option rebuilds missing grade and SDK files from an intact saved trace before continuing. Never use resumption to repeat a completed answer. The command keeps the original batch ceiling. It can refuse a restart if an early interruption consumed the remaining headroom. A local process lock is scoped to one ledger directory.

`charge` in a batch includes holds on client rejections within its assignments. The archive's `charge` sums batches and the optional page check. The final resume record per batch carries the **cumulative** extra settled overhead and uncertainty of interrupted work outside those assignments. Count these once. The default replay reconciles all three categories. A reservation is a conservative bound. It says nothing about the invoice, account credits or undisclosed prices.

## Reading the CSV

The [column calculations](../src/passages/metrics.ts) are deterministic. Each row is one attempted job. Join a matched pair on label, task, model and the fixed factor, either format or interface. Use `round` and `task` for repeated observations. Never treat one row per field or repeated round as independent research problems.

| Columns | Meaning |
|---|---|
| `strict`, `semantic`, `allFacts`, `decision` | Full grade, correct requested values plus decision ignoring support, values alone, decision alone. A missing or misplaced key gives no value credit. |
| `allSupported`, `groundedDecisionError` | All factual fields have the right values with valid citations. The latter also requires an incorrect or missing decision. |
| `recomputable`, `changedDecision`, `decisionGained`, `decisionLost`, `recomputedStrict`, `strictGained`, `strictLost` | [Offline calculation](../src/passages/derive.ts) with only the submitted operands. Require an existing string decision and parseable inputs. Replace the decision alone in a copy and repeat grading. Leave every other job unchanged. |
| `unsupportedResult`, `visibleUnsupportedResult` | All values and the decision match, but a field lacks support. The latter requires all target excerpts already visible on time. |
| `linkedResult` | Exploratory sensitivity requiring a complete session, correct values and decision, delivered URL and matching anchor for every field. It ignores quote length, extra keys and citation shape. It cannot recover an absent field. |
| `singleClaim`, `singleGrounded`, `singleStrict` | Separate [opening key check](../src/passages/opening.ts). Count opportunities to name a bare single claim or rename its sole wrapper, those with grounded opening evidence on time, and the full job passes after this change alone. For ineligible cases the last column retains the original grade. |
| `acquired`, `conveyed`, `visible`, `pointable` | Fields whose target page and normalized anchor appeared in a service hit, also survived the path, appeared together in an eligible display, or had an addressable passage. Visibility always uses the prefix before that stage's submission. |
| `refs`, `resolved`, `validRefs`, `copies`, `validCopies` | Fields using an ID, resolving to a prior passage, passing with an ID, supplying a copied pair or passing with that copy. Reusing one ID across two fields counts twice. |
| `bound`, `unbound`, `wrongBound`, `wrongBoundPassage` | Supplied pairs matched to delivered material, unmatched pairs, matched material from the wrong page, or matched material missing the required passage. Binding by itself gives no credit. |
| `copiedLabels`, `mixed` | Quoted fields containing at least one issued marker and supplied objects mixing the two citation formats. |
| `rosterMissing`, `rosterExtra`, `statedUnknown`, `knownUnknown` | Omissions and extra members after splitting the returned roster, explicit null for the missing month, and null with proof. No returned roster counts as both required members missing. |
| `answerTokens`, `otherTokens` | All output on completed submission turns, then all remaining generated tokens including tools and incomplete generations. A missing submission contributes zero answer tokens. |
| `labels`, `markerBytes`, `carriedMarkerBytes` | IDs issued, UTF-8 bytes inserted, and those bytes counted on each later model request carrying that display. The last quantity excludes instruction text and serialization overhead. |
| `indexBytes`, `displayBytes`, `clippedBytes` | Sum of serialized passage entries by display, all displayed tool bytes, and net reduction in native bytes due to markers including the truncation notice. Index size is a storage proxy, independent of heap usage. |
| `displaced` | Required field anchors absent on time from the displayed history but visible in an earlier native view that lost bytes to labels. Hold retrieval and every action fixed for this diagnostic. |
| `inputStop`, `admissionOver`, `removableStop` | Stops at the conservative input check, amount over the next request's admission threshold, and whether deleting only the displayed markers would have let that request through. Every inserted ASCII byte counts once in the next request's byte forecast. Keep prior usage, prompts and the rest of the truncated transcript fixed. This diagnoses the check alone. It cannot predict the next action or its likelihood of success. |
| `ms`, `startupMs`, `indexMicros`, `lookupMicros` | Agent loop elapsed time, separate startup, time spent attaching labels within the loop, and post-loop resolution including parsing and constructing the eligible lookup. |
| `inferenceUSD`, `exaUSD`, `settledUSD`, `reservedUSD`, `totalUSD`, `uncachedUSD` | Usage at pinned model rates, service cost including holds, settled execution, unresolved client requests, their combined upper estimate, and the same estimate without input caching. Consult the accompanying tables for cost sensitivity. |

The grader applies [normalization](../src/live/grade.ts) to compare evidence, including case folding, whitespace, escaped newlines and selected Markdown conventions. It compares official HTTPS host and path after removing `www.`, a trailing slash and fragments. Query strings are ineligible. The ID resolver preserves the offered passage itself. Short labels are local to a run and a display. They confer no authority to access other data.
