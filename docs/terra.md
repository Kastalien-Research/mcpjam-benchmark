# Reproducing the Terra web search pilot

[Results](../reports/terra/README.md) · [Original plan](terra-plan.md) · [Grader review and deviations](terra-review.md) · [Evidence](../evidence/terra/index.json)

## Verify the handoff without credentials

Use Node.js 24.12 or later. Run from the repository root. The package lock pins the client SDKs and all four servers.

```sh
npm ci --ignore-scripts
npm run terra:check
```

This runs the contract tests, including both paths against synthetic local responses, rechecks the compact evidence and compares all seven generated report files with the committed files. It needs a local loopback socket for the pinned stdio servers. After installation there are no paid calls. Open [the single-file HTML report](../reports/terra/index.html) locally. Service, sample and evidence-rule controls change the counts. The pair inspector shows the prompt, submitted values, attached references, evidence, decision and request costs. Only explicit external links leave the report.

| Command | Purpose |
|---|---|
| `npm run terra:demo` | Exercise all eight paths with scripted inference and a long fixture. |
| `npm run terra:replay` | Recheck the published packets, regrade citations and verify generated reports. No service processes or credentials. |
| `npm run terra -- plan` | Preview the default Firecrawl pair without reading credentials. |
| `npm run verify` | Run the full test and replay suite, including the development studies. |

## Repeat a small live comparison

Live execution is opt-in. Supply `OPENAI_API_KEY` and the relevant `EXA_API_KEY`, `FIRECRAWL_API_KEY`, `TAVILY_API_KEY` or `PERPLEXITY_API_KEY` via the process environment. With Google application default credentials, append `--project PROJECT_ID` and optionally `--secret-version NUMBER` (default 1) instead. Only the runner reads secrets. It checks model availability and package versions. There is no model fallback.

```sh
npm run terra -- run --live --label my-fire --providers firecrawl --tasks sqlite49
npm run terra -- replay --label my-fire
```

Use `--frozen` on that run to replace retrieval with the deterministic SQLite fixture. It still pays for model inference and needs only the OpenAI key. Use another label for every run. Each paired live comparison uses fresh agent and workspace state.

A small four-service replication uses two tasks. The first asks for dates from individual release logs and then applies an inclusive cutoff. The second requires actual web search, restricted to nodejs.org with a native domain allowlist, followed by a release-status decision.

```sh
npm run terra -- run --live --label core-one --providers firecrawl,exa,tavily,perplexity --tasks sqlite49,node22
npm run terra -- replay --label core-one
```

For the extension, repeat with `--tasks python312,employment` and a new label. Append `--round 2` and new labels to reverse which interface goes first. The round-one pilot ran Firecrawl’s first pair as a separate check, then the remaining three SQLite pairs, followed by one batch per task. Round two combined the two core tasks and the two extension tasks into two batches. Current service results can differ. Never pool the frozen control with live comparisons.

## The experiment

The unit is a provider, task and round. Each pair uses the same model, reasoning effort, opening, withheld follow-up, target sources, verdict rules and authorized service operations. Both paths have a persistent QuickJS workspace for calculation. The direct agent can use a documented JSON POST tool or synchronous POST from JavaScript. The MCP agent gets the pinned server’s discovered search and read tools. It has no direct network bridge. Server packages run with disposable loopback credentials. A metered parent forwards authorized traffic. Tavily hardcodes an origin, so its authenticated POSTs are redirected to that same gateway in the child. The experiment tests trusted, pinned local packages.

| Service | Local package | Enabled surface |
|---|---|---|
| Exa | `exa-mcp-server@3.5.1` | Basic and advanced web search, fetch |
| Firecrawl | `firecrawl-mcp@3.43.0` | Search and scrape |
| Tavily | `tavily-mcp@0.2.22` | Search and extract |
| Perplexity | `@perplexity-ai/mcp-server@1.5.0` | Search and context |

Independent calls in one generation can run in parallel. Parallel MCP calls get distinct persistent stdio connections to attribute upstream activity to the right invocation. JavaScript calls share state and execute in order. The runner joins tool outputs in request order. Timing starts after workspace startup and ends after the final answer. It includes network latency and local checkpoints. It excludes grading, Inspector export and package startup. Do not interpret these timings as isolated server latency.

## What reaches the model

The runner uses the [Terra model specification](https://developers.openai.com/api/docs/models/gpt-6.1-terra) and [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create). Each generation has up to 922,000 input and 128,000 output tokens in a 1,050,000-token context. Reasoning is medium. The runner requests encrypted reasoning with storage off, forwards every response item in order and disables automatic truncation. It has no cumulative input, output, turn, tool-call or service-request count cap. Billed input across turns includes prior context repeatedly. Only the largest single model input should be compared with the input limit.

- Opening and follow-up are JSON objects serialized in user messages. Only the current task and its output schema go into the request. The grader holds the key privately.
- Tool arguments are JSON objects. The runner keeps optional parameters optional in provider schemas. Strict function generation would change these schemas. It decodes unambiguous JSON, applies the runtime and gateway checks, and independently checks accepted calls against the advertised input schema during trace audit. A model-generated argument error can be observed and corrected. The two answers use [strict Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) plus local exact-field, type and duplicate-key checks.
- The model receives a serialized JSON envelope per tool call. Direct responses keep their fields. On MCP the host prefers native structured content, retains differing text and extra fields, and decodes complete JSON blocks once. For text-only tools, the host recognizes the pinned package’s document headers and preserves the text. Host-defined passage IDs are attached to source fields on both paths. The workspace separately retains the native objects. This is a host capability. It does not convert a text-only server into a natively structured one.
- References bind session, call, result, field path, URL, offset and original text. A script cannot mint evidence by printing a claim. The model only sees information on its own path. The observer has the upstream records for verification and never fills a server omission from that private view.

Read [the protocol](../src/terra/protocol.ts), [presentation code](../src/terra/evidence.ts), [grader](../src/terra/judge.ts) and [request audit](../src/terra/session.ts).

## Scoring and diagnostic checks

For each fact, verify the typed value and resolve its exact reference at the instant of submission. Check the specified source and the reviewed wording in the selected passage and in a single field from the same upstream page. Literal backslash sequences are preserved. Source matching uses task-specific wording and limited Markdown, whitespace and word-boundary handling. The checker never extracts answers from prose with a regular expression. A null indicating noncollection requires a citation. Null without a reference is an abstention. A decision derived from the submitted facts is recorded independently and cannot repair a wrong answer.

The primary statistic is **(MCP-only passes − API-only passes) / complete live pairs**. Both-pass and neither-pass counts retain the denominator. Costs, tokens and request counts remain separate. The [second rule](terra-review.md) was developed from first-round disagreements and frozen before the reversed runs. It is a sensitivity analysis. The same questions recur in both rounds, so the second round is a repeatability check on familiar material.

For the [same-response comparison](../src/terra/preservation.ts), take only upstream responses actually obtained by the MCP client. Render those exact objects through the direct host without issuing another HTTP request. Check for each required fact on the expected page, once by the appropriate deadline, in the input data and each rendering. Use the expanded rule for this diagnostic. A missing fact in a rendering would require inspection of both the server and host parser. This diagnostic cannot measure the quality of alternative queries that the direct agent might have chosen. Response size is measured in serialized UTF-8 bytes, independent of token usage.

Before live validation, the [saved-example check](../reports/terra/saved-checks.json) projected the original private responses from 128 archived trials. It exercised 99 structured MCP replies, 35 larger than 12 KiB. Across 373 supported test claims, replacing the source, removing the original record or changing the selected passage failed every time. Withholding the evidence until after submission rejected all 127 opening witnesses. These are test inputs constructed from known values. They are excluded from the live counts. With the original private run directory, use `npm run terra:saved -- runs` to repeat that additional check.

## Limits and money

The read-only gateway accepts priced ordinary search and public page reads on the selected SQLite, Python, Node.js and BLS release archives. It excludes unpriced enrichments, actions, arbitrary external fetches and other tool families. The [admission code](../src/services/meter.ts) lists the precise operation, argument and request-size limits. It admits Tavily fast search and Firecrawl web searches with bounded Markdown scrape options. Wrapper and service defaults can still constrain results. The sandbox limits a JavaScript invocation to 10 seconds of computation, 128 MiB of memory and 64 KiB of code. HTTP timeouts are five minutes for model generation and two minutes for service calls. A pinned SDK may time out sooner. The MCP client timeout is 150 seconds. A transport or funding stop leaves an incomplete experiment.

The existing ledger caps exposure at $5 per batch and $25 cumulative per run root. It reserves $3.265 before each model call, then settles to usage. This protects the full standard-context and long-context allowance. The remaining balance must cover a full reservation before another call, even if actual charges are usually much smaller. On an ambiguous failure the reservation stays outstanding. Retain the ledger and inspect incomplete attempts before any retry. Do not switch roots to evade a hold.

At the [standard Terra rates](https://developers.openai.com/api/docs/models/gpt-6.1-terra), the runner prices a million uncached input, cache-read, 30-minute cache-write and output tokens at $1, $0.05, $1.25 and $5 respectively. Above 272,000 input tokens it doubles input and cache rates and multiplies the output rate by 1.5 for that request. Reasoning is included in output. For retrieval, the runner uses reported costs or credits when available, otherwise a reservation-based estimate. It values Firecrawl and Tavily credits at $0.005 and $0.008 respectively as reference rates. See [Exa](https://exa.ai/pricing/), [Firecrawl](https://docs.firecrawl.dev/features/search), [Tavily](https://docs.tavily.com/documentation/api-credits) and [Perplexity](https://docs.perplexity.ai/docs/getting-started/pricing) for the underlying units. Account-specific discounts, free quotas and invoices were not checked.

## Evidence and Inspector

The [published packets](../evidence/terra/index.json) include the two submitted JSON answers, selected source excerpts, content hashes, turn order, usage, timing and recorded request metadata. Replaying revalidates the schedule, field support, evidence deadlines, decisions, domain-policy indicators, charges and aggregate reports. Hashes detect accidental changes relative to the archive. These packets do not independently prove what a live service returned. Rechecking the original bytes, request bodies or encrypted reasoning requires the private traces.

Paid runs store full records under the ignored `runs/LABEL/` directory. Each completed assignment has a private trace, a turn checkpoint log and a local `*.inspector.json` evaluation made with [MCPJam SDK 12.5.0](../src/terra/inspector.ts). The export includes tools, messages, token counts, latency and verdict, excluding opaque reasoning. No account upload or Inspector UI integration is required. Treat the entire runs directory as private.

To export a fresh verification set, create an empty directory and use `node src/terra/archive.ts export runs DIRECTORY LABEL [LABEL ...]`. A custom single pair can always be checked with `npm run terra -- replay --label LABEL`. The bundled report generator expects the complete core cohort and the four providers. `npm run terra:report` regenerates its seven files from the checked-in archive.
