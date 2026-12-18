# What a run measures

[Run the pilot](../README.md) · [Decisions and changes](experiment-log.md) · [Grading](grading.md)

**The benchmark owns the experimental variables it manipulates.** To compare two interfaces, the runner controls the model, catalogue, task, history, storage, resource limits, follow-up timing and grading. It can reconstruct the request before each completion. A server can add value by reducing the effort or uncertainty involved in turning an intention into an action and evaluating the result. We measure what an agent can establish and what it spends doing so.

All tasks here are public development cases. The two live jobs are a release lookup and a later change in how the evidence will be used. The controlled cases isolate loss of context and loss of information in a representation. The mix of tasks, frequency of interruptions, relative cost of false claims and omissions, and final weights remain open.

## The common host

- The TypeScript runner calls [OpenAI Responses](https://developers.openai.com/api/docs/guides/function-calling) directly. It sends an explicit message array and function schemas on every request, with storage disabled and no previous response ID. No ambient search tools, other servers, Codex session history or hidden scratch files enter the model request.
- The live comparison uses `gpt-4.1-mini-2025-04-14` and `gpt-5.4-mini-2026-03-17`. The latter uses reasoning effort `none`. Both use default sampling and can request parallel functions. The host executes the requested calls serially, returning each result separately. The order seed permutes assignments within task using a hash. It cannot fix model sampling or live retrieval.
- The host admits at most 24 assistant turns and 24 tool invocations, with 64,000 cumulative input tokens, 12,000 generated tokens, 4,096 generated tokens per response and 180 seconds per episode. Before each request it conservatively budgets one token per serialized UTF-8 byte plus framing allowances. This can stop a trial earlier than an exact tokenizer. Usage returned by the provider determines recorded token costs. A late or incomplete submission cannot pass.
- The server catalogue and system prompt are included in model input. The export reports the catalogue's serialized size separately in bytes. It does not infer a precise number of schema tokens from bytes. Elapsed milliseconds include model and tool waits. Live server and sandbox startup are separate. Wall time includes client and network effects. Storage latency inside the synthetic tools is not separately timed.
- Fresh trial state, the first submitted answer, no correctness feedback, and no retry of a model request. A follow-up is revealed even if the first answer was wrong. There is no conditioning on a correct opening. Bad calls consume budget. Ordinary task failures and exhaustion count. A setup, entitlement or transport fault stops the batch and prevents a complete archive. Incomplete batches require inspection. The ledger retains every reservation.

## Live Exa comparison

The runtime is pinned by [the lockfile](../package-lock.json). The runner uses [Exa MCP 3.5.1](https://www.npmjs.com/package/exa-mcp-server/v/3.5.1) over stdio and the [matching source revision](https://github.com/exa-labs/exa-mcp-server/tree/f23db31f02fe69b65bf2adf4df4f60c265445cb8). We chose an explicit search configuration including `web_search_exa`, `web_search_advanced_exa` and `web_fetch_exa`. The separately metered research agent and deprecated aliases are outside this comparison. This tests that configuration and host together. No hosted Exa server, Code Mode MCP condition or whole-provider ranking was tested.

Both arms use one key through the runner's gateway. A disposable per-process credential lets the pinned package call the loopback gateway via its supported API base override. The gateway records paths, JSON bodies, status, results, time and cost. It constructs a fresh upstream request using the same authorization for either arm. Provider-specific client reporting headers are omitted. The child has a restricted file policy and a socket guard for ordinary Node connections. Use only the pinned trusted package with this harness.

Each arm has a separate QuickJS WebAssembly instance for the whole job. Memory is capped at 32 MiB with a 512 KiB stack and a 1.5-second execution interrupt per script, excluding time in the metered service bridge. No operating-system access, arbitrary network or shared storage is exposed to generated JavaScript.

| Property | Documented API | MCP |
|---|---|---|
| Discovery | [Condensed reference](../src/live/sandbox.ts) inside the code tool, adapted from [Search](https://exa.ai/docs/reference/search) and [Contents](https://exa.ai/docs/reference/get-contents) | Tool descriptions and schemas as advertised, plus the same compute tool |
| Requests | Agent writes JavaScript invoking synchronous `post(path, body)` | Agent calls the published MCP tools directly |
| Persistent working data | JS globals and previous JSON responses | JS globals and prior MCP text replies |
| Display | Return value of generated code | Text blocks joined in order, or return value of local code |

The API agent chooses how much data to return from its program. The MCP agent can inspect stored tool replies with JavaScript, including beyond the display limit. The MCP workspace has no direct API bridge. In both arms a display is capped at 12,288 UTF-8 bytes and marked on truncation. MCP replies with additional structured content are recorded privately. The tested host passes text blocks to the model. The asymmetry in request construction, documentation, representation and local filtering is part of this comparison.

Up to eight service attempts across both questions, including nested calls and package retries. The gateway enforces a separate service counter in addition to the host's tool limit. Further attempts are recorded and blocked locally. Allowed requests cover ordinary searches of up to ten results using auto, fast, lite or instant and content extraction for up to three HTTPS pages on the official domains. No summaries, subpages or other paid endpoints. The search index, billing plan, remote service and model serving stack cannot be frozen in live runs. We retain query and result fingerprints for diagnosing drift.

## Controlled recovery

The [four cases](../src/recovery/cases.ts) use an in-process MCP client and server. A scripted opening runs four pairs of title search and document fetch. The history includes receipt IDs and passages. Before resumption the runner verifies a digest of the frozen corpus, every committed event and source availability in a throwaway clone. At least one required document has yet to be fetched. All interfaces have the same search behavior and dataset. All pay for the remaining work. Scripted acquisition costs are excluded.

| Interface | Behavior |
|---|---|
| A0 | Search titles and fetch documents with opaque receipts |
| A1 | Also reopen an exact observation |
| A2 | Also navigate prior operations by listing or filtering them |
| A3 | Also inspect a bounded overview of attempts, errors and previously observed document versions and receipts |

The measured primary cells use A0 and A3. The model gets the same objective and neutral resumption instruction under B0 (all opening events) and B1 (all opening events removed). Every continuation starts a new model request, including B0. A reference to the old receipt cannot reveal any passage by itself. A single result fits within 4,096 bytes. The controlled conditions exclude external scratch storage to isolate recovery. Source changes, partial context retention, host-specific summarization and unassisted opening strategies are outside the pilot.

The discovery diagnostic varies only one search description with A3. Repeatable records remain accessible. A separate stress condition makes each document available for a single successful fetch. Reopening committed history still works. This measures the consequences of transient evidence under a specific policy.

## Controlled omission

[The capture rule](../src/omission/capture.ts) requests one official page using an advanced-search configuration with 600 characters of context and up to 6,000 characters of page text. The historical tool used a larger default context. The smaller setting is deliberate. We reproduce only [the January 2026 context-present branch](https://github.com/exa-labs/exa-mcp-server/blob/d73599d42e2c17078f83b07994d8d5e9b91ab3ef/src/tools/webSearchAdvanced.ts#L196-L200). We check the actual payload for both retained facts and the absence of the detail before scoring. A missing context or a changed page can invalidate a new capture.

Each snapshot gets the full JSON, the historical context alone, or that context with an optional MCP operation returning the original. The opening asks for the release date. The recorded opening and its first answer are copied into two independent continuations. One asks for the last installer version, the other for the superseding version named in the captured notice. Neither sees its sibling. The optional original is available at every phase of the recovery arm. Each opening and continuation has an independent equal budget. The opening is billed once. The saved observation is part of opening input. Each delivered original fits under a 24,576-byte limit. The current-server probe feeds the identical raw object through the published advanced tool locally and verifies request equivalence.

The replay shows the consequences of a known omission on a selected modern response. It cannot establish how often the original tool lost relevant information, what its author expected, or what an older model would have done at the commit date.

## Passage references

The [last diagnostic](../reports/references.md) isolates the final binding of value to evidence. Each frozen input comes from a single newer-model live trial. The table includes 2–24 word passages, up to 360 characters, from official Python release results. For each retained passage, the URL and text must co-occur in the successful display at or after its retrieval. An MCP-origin passage must also occur with the URL in its own tool reply. Overlap verifies availability. It cannot prove what the model read or how it reached a conclusion.

The table stores a short ID derived from its URL and passage. Lookups are scoped to that table. Every model and format pairing sees exactly the same ordered rows within a source history. Only the output-format instruction changes. The archived table hash, ID list, matching rows, and independently available answer rows support the [scoring checks](grading.md#passage-references). Rebuilding the full table requires the local source trace. Its acquisition cost belongs to the original live job.
