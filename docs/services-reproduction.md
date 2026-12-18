# Reproduce the four-service comparison

Start with the [results](../reports/services.md) and [study plan](services-plan.md). A local replay verifies the record. A live run samples a changing service and a stochastic agent. Exact score agreement on a new run would be surprising.

## Check the published numbers without credentials

From the repository root use Node.js 24.12 or newer with npm. The live primary run used Node 26.5.1. The second installation used Node 24.15.0. Installation needs the registry or an npm cache. The tests start the four pinned packages against loopback fixtures. Replay itself needs no network.

```sh
npm ci --ignore-scripts
npm run verify
npm run services:replay
npm run services:replay -- --explain sv-audits-r1/firecrawl-registry-mcp
npm run services:replay -- --example sv-audits-r1/firecrawl-registry-mcp
```

Use `--explain` to inspect the passages, timing of delivery, submitted values, decision and service calls. Use `--example` for the corresponding evidence packet. Each result has an identifier formed from the `label` and `trial` in the [CSV](../reports/services.csv), joined with a slash.

```sh
node src/services/replay.ts --csv > reproduced.csv
node src/services/replay.ts --tables > reproduced.md
node src/services/replay.ts --fidelity > replies.csv
node src/services/replay.ts --admission > counts.csv
node src/services/replay.ts --order > order.csv
node src/services/continue.ts replay --csv > extra.csv
cmp reports/services.csv reproduced.csv
cmp reports/services-tables.md reproduced.md
cmp reports/services-fidelity.csv replies.csv
cmp reports/services-admission.csv counts.csv
cmp reports/services-url-order.csv order.csv
cmp reports/services-continuation.csv extra.csv
```

The [archive index](../evidence/services/index.json) covers batch hashes and the supplemental checks. Replay reconstructs each schedule, checks uniqueness and budget totals, associates recorded evidence with submission deadlines, and grades the answers again. It verifies the links from the reply and count diagnostics to the recorded assignments. The public copy contains short witnesses, submitted answers, request metadata and digests. Only holders of the private runs can inspect every original response, evaluate absence from an entire page, rebuild every model request and regenerate each local Inspector export. A checksum detects changes against a trusted copy. It cannot authenticate a vendor response.

## Choose a live validation budget

| Run | Agent assignments | Maximum reservation | Intended use |
|---|---:|---:|---|
| Offline replay | 0 | $0 | Regrade all recorded assignments |
| `services:probe` | 0 | $0.304 | Try one search and one page read per server, allowing for retries |
| `pilot` | 8 | $1.424 | Smoke test all eight paths on a shared development task |
| `check` | 16 | $2.848 | Reproduce the separate two-task validation |
| `releases` or `audits` | 16 each | $2.848 each | Run one half of a primary round |

For a single live validation use `check`. It exercises a native search restriction and an explicit unknown. It does not estimate a stable pass rate. Each ceiling protects one batch at the specified reference rates. The ledger also enforces a $25 cumulative development limit in `runs/spend.jsonl`. Keep it and use a single shared run directory across checkouts for the same budget. A model interruption can leave the full reservation open even though the actual cost was lower. Unsettled allowances and per-credit conversions are estimates.

Supply `OPENAI_API_KEY`, `EXA_API_KEY`, `FIRECRAWL_API_KEY`, `TAVILY_API_KEY` and `PERPLEXITY_API_KEY` to the parent process through the environment. Alternatively, give the parent application-default Google credentials with access to secrets of those names and append `--gcp-project YOUR_PROJECT --secret-version 1` to live commands. The numeric version defaults to 1. The plan and public replay read no credentials. Keep the existing search-only scope and do not expose the local proxy or raw trials.

```sh
npm run services:probe
npm run services:probe -- --live --label preflight
npm run services -- plan check --label validation --seed validation-2
npm run services -- run check --label validation --seed validation-2
npm run services:replay -- --local validation --probe preflight
```

The probe and agent run above are separate billable operations. The check can run alone. A label must be fresh, use letters, digits, underscores or hyphens, and start with a letter or digit. The runner writes a manifest with the Git revision and a separate trace, grade and `@mcpjam/sdk` export for every assignment. Inspect `runs/validation/*.inspector.json` locally. This study did not upload transcripts to a hosted Inspector.

## Run the primary design

For a new study use the current request policy on both paths. Historical replacements are specific to the two affected Firecrawl pairs in the published run. Do not schedule replacements for an ordinary research failure. Run one block at a time. Check the receipts, timeouts, denials and remaining allowance between blocks.

```sh
npm run services -- plan releases --round 1 --label releases-1
npm run services -- run releases --round 1 --label releases-1
npm run services -- run audits --round 1 --label audits-1
npm run services:replay -- --local releases-1 audits-1
```

Repeat with `--round 2` and `--round 3` and new matching labels. The default seed is `matched-search-1`. Within each task and provider, the first interface reverses in the second round. The two halves and their round numbers must both be present before reporting a complete comparison. The replay command accepts a subset of completed batches for inspection. An unfinished batch has to be resolved before replay.

If a service interruption invalidates a job, review the failed attempt before resuming. Preserve the original suite, seed, round and label. The following example is for an OpenAI 503 during the second audit round.

```sh
npm run services -- resume audits --round 2 --label audits-2 --interruption openai-503
```

Other interruption codes are `service-5xx`, `transport`, `rate-limit` and `export`. The runner verifies the contiguous prefix, preserves charges from the interruption, and checks that the remaining work fits within the original ceiling. Only `export` may rebuild missing local exports from an existing full trial. Never treat an invalid setup as a graded service failure.

## Optional input count diagnostic and private replay

Run this only on a complete set of local primary batches. Without `--live` the first command prints a reservation plan. With `--live` it sends reconstructed inputs to the [input count endpoint](https://developers.openai.com/api/reference/resources/responses/subresources/input_tokens/methods/count) using the model credential. It cannot generate answers or execute tools. Keep label order fixed when combining the data. An interrupted count run can resume using the same command.

```sh
npm run services:count -- --label counts releases-1 audits-1 releases-2 audits-2 releases-3 audits-3
npm run services:count -- --live --label counts releases-1 audits-1 releases-2 audits-2 releases-3 audits-3
node src/services/replay.ts --local --counts counts --admission releases-1 audits-1 releases-2 audits-2 releases-3 audits-3
node src/services/replay.ts --archive --dir .local/my-study --counts counts releases-1 audits-1 releases-2 audits-2 releases-3 audits-3
node src/services/replay.ts --dir .local/my-study
```

Use a new directory for each archive. Omit `--counts counts` when no input count measurements exist. The compact export includes short text from the answers and the recorded sources. Review it before sharing. The [per-hit diagnostic](../src/services/fidelity.ts) uses only the existing private recordings and needs no additional API calls.

## Read the diagnostics

- In the [reply check](../reports/services-fidelity.csv), each row is a source and one requested field or sampled text position. `both` means the URL and target occur in that representation. `text` and `url` indicate that only one occurs. `neither` means neither occurs. `absent` means the package did not return structured content for that call. Positions and call numbers are one-based. Repeated results, even within one task, generate separate rows.
- The [display comparison](../reports/services-url-order.csv) includes only direct API results that match the unmodified JSON display up to the host limit. The before and after columns list the visible target names in that individual display. A gain can duplicate evidence delivered through another action. The numbers are independent of any new model behavior.
- The [input measurements](../reports/services-admission.csv) report cumulative prior input, the forecast, the provider count, known usage on controls and remaining headroom. The allowance is in billionths of a dollar. The archive counts it separately from the agent experiment.
- The [single-turn check](../reports/services-continuation.csv) uses only primary requests the original byte check denied. A tool request is recorded without running it. Costs here cover only the new inference. Original grades and SDK files remain unchanged.

For a private replication of the single-turn check, first build the local archive with counts. The plan and replay use no credentials. Only `run` is billable. It needs the original private recordings in `runs/`, the model credential and a fresh output label. If interrupted, rerun the same command to verify the prefix before continuing. Never use a new label for a completed continuation.

```sh
node src/services/continue.ts plan --dir .local/my-study --label extra
node src/services/continue.ts run --dir .local/my-study --label extra
node src/services/continue.ts archive --dir .local/my-study --label extra --file .local/extra.json
node src/services/continue.ts replay --dir .local/my-study --file .local/extra.json
```
