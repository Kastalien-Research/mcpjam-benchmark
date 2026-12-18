# Reproducing the measured-admission comparison

Start with [the results](../reports/measured.md), [prospective rules](measured-plan.md) and [deviation log](measured-deviations.md). Node.js 24.12 or newer and npm are required. Run from the repository root. The test suite starts real pinned packages against local fixtures, so loopback and subprocess access are required. No hosted search or inference is used in verification.

## Verify for free

```sh
npm ci --ignore-scripts
npm run verify
npm run measured:replay -- --explain ma-python312-1/firecrawl-python312-mcp
npm run measured:replay -- --explain ma-control-2/firecrawl-registry-mcp
```

Open [the standalone HTML](../reports/measured.html) locally. The switches change only token admission and quote verification. A column is one matched pair. The detail pane shows the submitted values, quoted text, required pages, decisions and measurement receipts. The table includes both assigned directions. The external links open only on request.

The first command below prints the exact sequence of batches. The others reproduce files in a temporary directory. The repository tests also check that these outputs match.

```sh
node src/services/schedule.ts
out=$(mktemp -d)
node src/services/replay.ts --scheduled --dir evidence/measured --csv > "$out/measured.csv"
node src/services/replay.ts --scheduled --dir evidence/measured --admission > "$out/measured-admission.csv"
node src/services/replay.ts --scheduled --dir evidence/measured --fidelity > "$out/measured-fidelity.csv"
node src/services/replay.ts --scheduled --dir evidence/measured --order > "$out/measured-url-order.csv"
node src/services/replay.ts --scheduled --dir evidence/measured --tables > "$out/measured-tables.md"
node src/services/explorer.ts > "$out/measured.html"
node src/services/regrade.ts --csv > "$out/services-literal.csv"
node src/services/sensitivity.ts --csv > "$out/measured-sensitivity.csv"
for file in "$out"/*; do cmp "$file" "reports/$(basename "$file")" || exit 1; done
```

The [public archive](../evidence/measured/index.json) contains short evidence witnesses, submissions, per-turn usage, prices, display metadata, request digests and the correspondence between actions, sources and replies. Replay reconstructs the schedule and checks the assignments, policy consistency, admission arithmetic, deadlines, digests, totals, grades and Inspector verdicts. A digest checks consistency with a trusted copy. It cannot attest to an external response, prove an absence from text withheld from the public archive or reconstruct an omitted full request.

## Small live checks

Planning is free. The commands beginning with `npm run services -- run` use paid services. Choose a new label for each independent batch. The four-assignment pilot needs only `OPENAI_API_KEY` and `FIRECRAWL_API_KEY`. A fresh block additionally needs `EXA_API_KEY`, `TAVILY_API_KEY` and `PERPLEXITY_API_KEY`. Supply environment variables or append `--gcp-project PROJECT_ID` to the live command to read those secret names with Application Default Credentials. The default Secret Manager version is `1`. A numeric `--secret-version` overrides it.

```sh
npm run services -- plan measured-pilot --seed measured-1 --label check-firecrawl
npm run services -- run measured-pilot --seed measured-1 --label check-firecrawl
npm run services:replay -- --local check-firecrawl --tables
```

The pilot checks the setup but can finish without a threatened request. To verify the count path deterministically without paying, run `node --test test/measured.test.ts`. For one fresh question on all four services, try the Python installer task. Its costs and model behavior can change between runs.

```sh
npm run services -- plan fresh-python312 --round 1 --seed measured-1 --label check-python
npm run services -- run fresh-python312 --round 1 --seed measured-1 --label check-python
npm run services:replay -- --local check-python --admission
npm run services:replay -- --local check-python --tables
```

The runner reserves up to $1.328 for the pilot, $2.624 per fresh block or $2.656 per original Firecrawl block. The shared ledger must fit the entire next block before it starts. The $25 cumulative limit and $5 per-batch limit still apply. Preserve the ledger and the recording directories. Never delete them to bypass a ceiling. The workload, including unresolved service prices, and the conservative allowance for the count endpoint are separate in the [attempt CSV](../reports/measured.csv).

## Repeat the study or inspect a partial run

Use the output from `node src/services/schedule.ts`. For each row, use the label, suite, round and seed shown. Run one block at a time. The last number is its maximum reservation in USD. For example, the first fresh block follows the pilot and first control.

```sh
npm run services -- plan fresh-node22 --round 1 --seed measured-1 --label ma-node22-1
npm run services -- run fresh-node22 --round 1 --seed measured-1 --label ma-node22-1
npm run services:replay -- --local ma-node22-1 --csv
npm run services:replay -- --local ma-node22-1 --explain ma-node22-1/firecrawl-node22-mcp
```

Use the current implementation for a replication. It incorporates the documented recovery of an invalid-parameters response. Compare the pilot, controls and fresh tasks separately. Do not combine a partial prefix with the reported full results. On interruption, inspect the ledger, saved prefix and any private `invalid-*.json`. Resume a genuinely unfinished batch with the identical command, changing `run` to `resume` and adding `--interruption` with the appropriate reason. See the [driver](../src/passages/driver.ts) and [allowed reasons](../src/passages/batch.ts). The narrow `tool-parameters` path restores a saved paid opening with no upstream request. Ordinary tool errors are now returned to the agent directly. A failed but completed job is already a result.

The following checks require the full original private recordings in `runs/`. They use no hosted services. The first emits a digest and counts per job, re-executing JavaScript and MCP tools against the recorded responses with no credential access. The re-execution compares each model request hash and count request, every upstream body, each reply, the host displays, the stop reason and the final grade. It omits timing comparisons. A timestamp suffix on a specific Exa HTTP 400 tool error can be restored after all other text matches. Such cases are flagged in `restoredClocks`. Replaying a local transport cannot reproduce historical network latency.

```sh
out=$(mktemp -d)
node src/services/rehearse.ts > "$out/playback.csv"
cmp "$out/playback.csv" reports/measured-playback.csv
node src/services/replay.ts --scheduled --archive --dir .local/measured-copy $(node src/services/schedule.ts | cut -d' ' -f1)
node src/services/replay.ts --scheduled --dir .local/measured-copy
```

Use a new directory for an archive. To check a private prefix, pass the number of complete blocks to `node src/services/rehearse.ts`. A compact archive alone never triggers playback or a new model call. Original submissions, citations, bills and Inspector exports remain available to the operator under `runs/<label>/`. Raw model exchanges and full service responses stay private.

## Reading the outputs

- [Attempts](../reports/measured.csv) includes every assignment. The four outcome columns are `legacy`, `countOnly`, `literalOnly` and `strict`. Only `strict` is the live outcome. Other fields describe the live attempt, including work after an old stop. A gain from one intervention can depend on the other. Use `strict - legacy` for the joint change.
- [Admission](../reports/measured-admission.csv) counts requests. The `remaining` field is the margin *after* subtracting the prospective count. A negative value means the runner refused it. Accepted requests must match the generation's input receipt exactly. A denied request has no actual generation.
- [Reply samples](../reports/measured-fidelity.csv) pair content and URLs in the same upstream hit with the server reply and immediate host display. A repeated passage can appear in several hits. [URL order](../reports/measured-url-order.csv) tests reordering fields in eligible direct API displays offline. Neither diagnostic estimates a new answer.
- [Prior quotation audit](../reports/services-literal.csv) applies literal copying alone to every earlier recorded assignment. [October sensitivity](../reports/measured-sensitivity.csv) separately tests two BLS wording and formatting issues. [Generated tables](../reports/measured-tables.md) distinguish schema, decision, delivery, repeat and task-family effects. All reported dollars use the benchmark's fixed price model.
