# Reproducing the web search pilot

[Overview](../README.md) · [Protocol](protocol.md) · [Grading](grading.md) · [Results and costs](../reports/validation.md)

## Free verification

Install Node.js 24.12 or newer, npm and Git. The live measurements used Node 26.5.1. We also verified the replay and test suite on Node 24.15.0. Use the repository root. The lockfile pins the dependencies, including `@mcpjam/sdk` 12.5.0, `@modelcontextprotocol/sdk` 1.32.3, `exa-mcp-server` 3.5.1 and `quickjs-emscripten` 0.32.0.

```sh
npm ci --ignore-scripts
npm run replay
npm run check
```

Installation normally needs the npm registry. The other two commands require no model access, search account or cloud credentials. `replay` uses only files. `check` runs TypeScript and the tests, including a child process for the published server and a local mock on an ephemeral IPv4 loopback port. If local sockets are prohibited, use `npm run replay` and run the integration tests on a host that permits loopback. `npm run verify` runs the checks and replay together.

Expect 193 assignments from 21 batches with $1.255152 recorded, including two captures. These figures describe archived work. Running the checks does not incur that charge. `npm run verify` also replays the [passage follow-up](passages-reproduction.md). Inspect one assignment or regenerate the [metrics](../reports/metrics.csv) without npm's command banner.

```sh
npm run replay -- --explain d-live-2/python-mcp-new
npm run replay -- --example d-live-2/python-mcp-new
npm run replay -- --example c-lumen/lumen-A3-B1
npm run replay -- --summary
npm run replay -- --summary d-live-1 d-live-2 d-live-3
npm run replay -- --summary c-cue-1 c-cue-2
node src/replay.ts --csv > reproduced.csv
cmp reports/metrics.csv reproduced.csv
```

Use the first two CSV columns as `batch/trial`. The `--explain` view shows the verdict and the evidence behind it. Live examples show an available evidence route for each field with one-based request and action numbers. The `--example` view gives the full projected JSON including zero-based offsets. With omission assignments, all three rows refer to one example.

By default `--summary` displays each batch separately. Listing batch names after the flag combines repeated blocks while preserving the original pairs. The command checks that the sets of assignments, live policies and any frozen omission responses match. Order can vary. It reports repeat disagreement by comparing every pair of attempts at the same task through the same interface and model. These comparisons overlap. See [the Exa report](../reports/exa.md) for the preselected three-block analysis.

## Credentials

For paid trials, inject `OPENAI_API_KEY` and, if using live search, `EXA_API_KEY` into the runner's process. The runner does not load an environment file. Model-only suites never request the Exa credential. A capture requests only the Exa credential. All operations use the same provider account within a comparison. Ensure the selected account has access to the [model snapshots](../src/budget.ts) and ordinary Exa search and page contents.

Alternatively, configure Google Application Default Credentials with permission to access the same secret names in your project. Add `--gcp-project YOUR_PROJECT_ID` to **each** paid command. The default secret version is `1`. Use `--secret-version 2` to pin another positive integer for both secrets. This selects Secret Manager in place of environment values. Project IDs, key values and authorization headers are excluded from run manifests. Do not use key values as labels or command arguments.

## Repeat the validation

First check the ceilings. Planning does not access a network, fetch secrets or acquire a capture. It checks the local ledger and the requested suite's maximum at the configured rates.

```sh
npm run capture -- plan
npm run bench -- plan validation --seed fresh-1
```

The combined ceiling is $0.007 + $3.9884 = **$3.9954**. For a smaller run, `quick` has a $1.04 ceiling and needs no separate capture. The following commands incur usage.

```sh
npm run capture -- run --label my-capture
npm run bench -- run validation --capture my-capture --label validation-1 --seed fresh-1
```

The first command validates both retained facts and the omitted detail. If the live page or service changes enough to fail the [capture rules](../src/omission/capture.ts), stop that comparison. Keep the record of the failure. The `pilot` or `generations` suites can still run independently. Never substitute an unverified view or count a missing setup as a task loss.

Then inspect the private results without additional paid calls.

```sh
npm run replay -- --local validation-1
npm run replay -- --local validation-1 --summary
npm run replay -- --local validation-1 --explain validation-1/python-mcp-new
node src/replay.ts --local validation-1 --csv > runs/validation-1/metrics.csv
```

`--local` checks all stored model requests, reconstructs available evidence, reruns the grader and verifies the original Inspector exports. A completed batch has a `complete.json` file. In the omission test, an assignment passes only if its opening and **both** branches pass. Review the individual phases when testing the effect of the omission.

## Suites and run order

Use `npm run bench -- plan SUITE`, then `npm run bench -- run SUITE --label NAME --seed SEED`. The seed sets assignment order. Model sampling and web search remain variable. A label must be new, begin with a letter or digit and use at most 63 letters, digits, hyphens or underscores. Repeats use fresh state. A single suite can run multiple experiments.

| Suite | Assignments | Ceiling USD | Contents |
|---|---:|---:|---|
| `quick` | 8 | 1.0400 | Live pairs and four Lumen continuations |
| `pilot` | 20 | 2.2640 | Initial B and full C |
| `validation` | 30 | 3.9884 | Both snapshots live, full C and one omission block, requires `--capture NAME` |
| `smoke` | 1 | 0.1020 | Full-history Lumen via A0 |
| `lumen` / `expand` | 4 / 12 | 0.4080 / 1.2240 | Lumen only / remaining recovery families |
| `recovery` / `transient` | 16 | 1.6320 | All four families, repeatable / one-shot sources |
| `live` / `earlier` | 4 | 0.6320 / 0.4032 | Live pairs on the newer / earlier snapshot |
| `generations` | 8 | 1.0352 | One live block on both snapshots |
| `omission` | 6 | 1.3212 | Two models, three views, three questions per assignment, requires `--capture NAME` |
| `discovery` / `one-shot` | 16 | 1.6320 | A3 description change, repeatable / one-shot |
| `api-guide` | 4 | 0.4032 | Direct API wording change on the earlier snapshot |
| `citations` | 8 | 0.5872 | Two frozen passage tables, both models and formats, requires `--from LABEL` |

The citation suite needs a completed local batch containing both newer-model Python trials. For example, after validation use `npm run bench -- run citations --from validation-1 --label refs-check --seed address-1`. This incurs additional model usage. The passage table comes from the original private traces. The checked-in excerpts cannot reconstruct a complete table.

The following correspondence reproduces the pilot's experimental conditions. Each file embeds its exact plan, source revision, seed, rates, sequence, limits and runtime. Historical grades are preserved for offline replay. Fresh trials use edition 2 of the recovery rubric.

| Saved labels | Suite and seed |
|---|---|
| `a-lumen`, `b-initial` | `smoke pilot-1`, `live pilot-2` |
| `c-lumen`, `c-others` | `lumen c-first`, `expand c-first` |
| `d-live-1` through `d-live-3` | `generations` with `matched-1` through `matched-3` |
| `d-frozen-1` through `d-frozen-3` | `omission` with `omission-1` through `omission-3`, shared source `capture` |
| `c-cue-1`, `c-cue-2` | `discovery` with `guided-1` and `guided-2` |
| `c-transient`, `c-transient-2` | `one-shot` with `guided-3` and `guided-4` |
| `host-1` through `host-3` | `api-guide` with `reference-1` through `reference-3` |
| `independent` | `validation fresh-1`, fresh source `check-capture` |
| `refs-1` through `refs-3` | `citations` with `address-1` through `address-3` from the corresponding `d-live-` batch |

## Accounting and interruptions

The [ledger](../src/budget.ts) stores integer billionths of a US dollar and reserves each potentially paid request before sending it. Counts include repeated requests, errors and all attempted tasks. Reported costs use actual token usage, including cache hits. The [gateway](../src/live/gateway.ts) takes the response's `costDollars.total` when available and estimates a successful unpriced call. A missing settlement keeps the reservation charged against the remaining allowance.

| Pinned assumption | Input / cached input / output per million tokens, or service operation |
|---|---|
| [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini) | $0.75 / $0.075 / $4.50 |
| [GPT-4.1 mini](https://developers.openai.com/api/docs/models/gpt-4.1-mini) | $0.40 / $0.10 / $1.60 |
| [Exa](https://exa.ai/pricing) | $0.007 per auto or fast search up to ten results, $0.004 per lite or instant search, $0.001 per page per requested content type on separate reads |

The configured ceilings are **$5 per batch and $25 cumulative per ledger**. The ledger covers one checkout. It cannot limit unrelated spending on the same account. Do not split active paid runs across checkouts. A changed provider rate, remote error, special entitlement or an operation outside the runner may change the invoice. Confirm prices before refreshing the rate table. Preserve prior rate tables for historical replay.

A local `runs/active.lock` directory prevents concurrent batches. On interruption, preserve `runs/spend.jsonl` and all incomplete traces. Check that the previous process has exited before removing an empty stale lock with `rmdir runs/active.lock`. An interrupted invocation may have an unsettled reservation even when no response was saved. Inspect the ledger before authorizing another label. The runner never overwrites or retries an incomplete batch.

## Evidence and privacy

The runner writes `runs/LABEL/manifest.json`, a private trace, `.grade.json` and `.inspector.json` per assignment, then `complete.json`. The local SDK export includes model context and tool content. Treat the entire ignored `runs/` directory as sensitive. A future live trial can contain untrusted text, code, URLs or personal data.

The [archive](../evidence/index.json) keeps hashes, tool arguments, timings, usage, short excerpts and submitted answers. Recovery uses synthetic documents that can be reconstructed in full. Private originals are required to inspect uncaptured source content, repeat passage extraction, rerun the current-server probe or build a different grader from the initial live results. A hash detects a change relative to its recorded digest. It does not authenticate a provider.

To build an optional compact archive locally, use a **new** directory and include the originating live batch for any `citations` batch. The creation step verifies raw files and, for captures, starts a local copy of the pinned server against saved data. It performs no paid searches or model calls.

```sh
node src/replay.ts --archive --dir runs/review-1 validation-1
node src/replay.ts --dir runs/review-1
```

Review all arguments, excerpts and identifiers before sharing any archive. Projections minimize content but cannot certify that future agents or web pages supplied no sensitive values.

## Metrics guide

| Columns | Meaning |
|---|---|
| `batch`, `trial`, `model`, `kind`, `task`, `arm`, `phase` | Stable assignment and comparison identifiers. Omission has an opening and two forks. Citation task names identify where the passage table came from. |
| `history`, `transient` | B0 full, B1 cleared, 1 for a one-shot source. Blank means inapplicable. |
| `strict`, `values`, `original`, `ignoreQuoteLength` | All claims pass, all values correct, historical recovery verdict, and live sensitivity to relaxing only quote length. |
| `required`, `supported`, `correctUnsupported`, `issues` | Field counts and reasons. For the omission test, shape, timing and quote length are also checked at submission level. |
| `sourceAvailable`, `replyAvailable`, `displayAvailable` | Counts of live fields whose required passage was available from the official hit, the server reply and the delivered text respectively. Each field counts once. Reply is blank on the API path. |
| `turns`, `actions`, `errors`, `exaRequests`, `blocked` | Inference calls, model-visible tool attempts, tool errors, upstream requests, and requests denied locally. A JavaScript call can make multiple requests or none. |
| `input`, `cached`, `output`, `catalogueBytes`, `displayBytes`, `truncations` | Cumulative token usage including cached input as a subset, schema size measured once, tool display volume and host clipping count. |
| `ms`, `inferenceMs`, `actionMs`, `startupMs` | Episode elapsed time, model wait, action wait and separate live startup in milliseconds. |
| `inferenceUSD`, `exaUSD`, `totalUSD`, `uncachedUSD` | Metered inference, live retrieval, sum, and sum at uncached input prices. Add the separate capture amounts in the index once. |
| `duplicateFetches`, `repeatedQueries`, `firstHistoryAction`, `firstNewAction` | Repeated work and one-based milestones. No milestone gives a blank. |
| `priorRequired`, `priorVisible`, `priorCited`, `pureHistorical`, `newRequired`, `newVisible`, `newCited` | Distinct passages required, visible and cited by acquisition stage. Pure historical reuse excludes documents fetched again or retried. See [the exact rules](grading.md#recovery). |
| `originalReads` | Successful `open_original` calls in that phase. |
