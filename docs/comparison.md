# Running the web search comparison

[Results](../reports/comparison/README.md) · [Plan fixed before the new runs](comparison-plan.md) · [Review queue extension](queue-plan.md) · [Terra setup and limits](terra.md)

## What is the unit of comparison?

The live unit is a research job attempted through the API and MCP interface of the **same provider**. Both paths receive identical objectives, a persistent JavaScript sandbox, the same account permissions and evidence requirements. A direct agent can issue documented POSTs from its sandbox. An MCP agent calls tools from the local pinned package. It cannot make a direct HTTP request. Native JSON stays available to the workspace. The host adds receipts to the information each path actually returned. Only the grader has both views.

Keep these experiments separate.

| Evidence | Unit | What it can tell us |
|---|---|---|
| Live inventory | One job × four providers × two orders | Work and outcomes under each complete interface. Requests and retrievals can differ. |
| Saved search audit | 60 actual searches from the earlier 32 pairs | Which URLs, numeric scores and service IDs survived formatting, conditional on those searches. |
| Fixed-response support task | Five tools × two presentations × three arms | Can the model use a retained detail and then produce the service ID? Does an optional original restore that capability? |
| Queue follow-up | Seven recorded multi-hit searches × three arms | Can the model apply a numerical review rule to real lists? |
| Control forwarding | Five search tools and their direct requests | Which declared fields reach the request boundary. |
| Change one value | Five tools, 21 local package calls | Whether different service responses that require different answers produce indistinguishable tool results. |
| Recovery | Four synthetic cases × two interfaces × two histories × two source lifetimes | Which work is recoverable after interruption. These are benchmark-owned MCP designs. |
| Historical replay | 64 earlier MCP sessions, eight questions, the same 200 successful calls rendered both ways | Which task facts the present host could expose on that recorded data. No new agent performance estimate. |

No person or company is graded. The tasks are purposively selected. Orders share content. Service calls and individual fields within a job are correlated. A score for this mix would change with the frequency and economic cost of each kind of work.

## How to verify without credentials

Use Node.js 24.12 or newer. A clean install needs access to npm or a populated cache. Verification makes no model or search purchases. The installed MCP programs use local loopback sockets and disposable credentials. Permit localhost in your development sandbox.

```sh
npm ci --ignore-scripts
npm run comparison:check
npm run verify
```

The first check regrades the published packets and compares generated reports. The full suite also runs adversarial graders, pinned MCP packages and archived experiments. To rerun the exact request and response fixtures through all installed packages, use `npm run comparison:packages`. The CLI verifies the returned formats before comparing the results with the recorded files.

The [evidence directory](../evidence/comparison/) contains no account keys, complete live documents or hidden reasoning. A hash can detect changes relative to a recorded packet. It cannot prove an external service actually returned those bytes. The short controlled packets include the fixture data or the code that reconstructs them. Compact live evidence records the submitted values, opaque references, matched normalized spans, source locations, retrieval and delivery hashes, prices, tokens and deadlines. Independent verification of the full prompts, HTTP bodies and native replies requires the original private traces.

## Live research

The opening asks for release dates for a closed set of three builds and the newest build eligible on the cutoff. The second request arrives only after a strict JSON answer. The agent then identifies the inventory entries, classifies each and selects what to ship. We froze the date and identifier checks before inference against the [3.50.1](https://www.sqlite.org/releaselog/3_50_1.html), [3.50.2](https://www.sqlite.org/releaselog/3_50_2.html) and [3.50.3](https://www.sqlite.org/releaselog/3_50_3.html) release pages. The closed candidate set makes it possible to verify both inclusion and exclusion.

A pass requires a successful opening search, three supported dates, the right initial choice, three supported inventory matches, three correct dispositions and the final selection. The host binds the submitted reference to an actual passage on the correct page by the submission deadline. Each witness must also match an original field on that page. For dates we accept an exact release heading or the patch-specific change heading. For inventory we require the expected label and full published identifier in the cited passage. Normalization handles case, Markdown emphasis, escaped underscores and whitespace. This is a finite source checker. Review unrecognized evidence separately. The model never has to regenerate a 64-digit identifier.

A fact is **ready** if usable evidence for the later question arrived before the first answer. It is **reused** when the later submission actually cites that earlier reference. A follow-up request counts a new upstream operation after the first submission. An exact repeat also requires an identical request body and path. Full timing includes model and service calls and capture during the session, excluding package startup, grading and Inspector export. A live difference includes agent strategy, service drift, network latency and host effects.

## Fixed responses and omissions

The search audit matches individual upstream result positions and exact URL strings. It checks each layer separately, including service JSON, a direct rendering, the native reply and the delivered MCP rendering. Top-level search IDs and scores are checked against both structured fields and the original reply. The initial text preceding the first result is a preamble, excluded from the result count. Repeated URLs count as separate results. Exa basic and advanced are distinct tools. Some search replies include no results and still have a request ID.

For the two-row support test, real packages take requests against a controlled backend with synthetic request IDs. The first question concerns a URL. Only after submission is the support investigation revealed. A document ID does not satisfy a service-level request ID. [Tavily documents this support use](https://docs.tavily.com/documentation/api-reference/endpoint/search). The retained URL provides a negative control for general difficulty. The third arm gives the same MCP view plus a separate tool for the original observation, keyed by receipt. It never supplies the answer automatically. Comparing it with native MCP includes the tool's discovery and use. No deployed package receives credit for that experimental feature.

The [queue extension](queue-plan.md) uses the actual earlier deliveries. Its threshold is a workflow choice. It has no interpretation as a probability of correctness. A handoff must preserve the observation receipt and result count, as well as all and only the eligible positions. Missing numeric evidence forces an unresolved handoff even if the answer happens to match. A justified empty list and a null abstention differ. These tasks deliberately target an observed omission.

## Opening requests and response sizes

The post-run [cost analysis](../src/comparison/overhead.ts) reconstructs 80 initial model requests from the instructions, structured objectives, JSON Schema and eight actual tool lists in the [size audit](../evidence/comparison/overhead.json). The runner checks each request hash against the published record and then requires byte-for-byte equality after removing the tool list within each pair. It computes the difference in observed input tokens before any results arrive. No tokenizer approximation is needed. Each pair has the same task, provider and round. The results describe the selected schemas and direct API wrapper on this host. Cache pricing and later generations make this a different measure from total cost.

For each successful inventory call through MCP, the audit also serializes the service body and native package reply as compact JSON. It holds the observation fixed and counts the UTF-8 bytes in both full host renderings, including references. These lengths exclude HTTP framing, transport wrappers and the rest of the prompt. The host [collapses equivalent structured and text content](../src/terra/evidence.ts) while retaining nonduplicate extras. Byte counts do not measure semantic fidelity or establish what another agent would have done.

Run `node src/comparison/overhead.ts packages` to check that installed tools match the snapshot. The `private` option instead recomputes lengths from the original inventory traces. Public replay verifies receipt, response and trace links without access to the original bodies.

## Change one value

Run `npm run comparison:contrast` after installation. This is a post-run diagnostic. It uses the real installed packages against loopback fixtures, with no inference or outside search. Start with the [two-result fixture](../src/comparison/omission.ts). Repeat the same query and tool arguments, changing only the service ID, then only the first result URL. For Tavily also change only the first score, from 0.8010035 to 0.7810035, preserving rank. Finally repeat the original.

The [checker](../src/comparison/contrast.ts) verifies the incoming request body hash and the expected JSON at the gateway. It compares the complete serialized MCP tool result and the full host presentation separately. Transport envelopes and timing are outside the comparison. Session and call labels are fixed to prevent unrelated receipt changes. A copy of every synthetic response and reply is in [contrasts.json](../evidence/comparison/contrasts.json).

The direct view changed with every edit. The URL edit changed all five native tool results, and the exact repeats changed none. Altering the service ID changed Firecrawl and Exa advanced. The two Tavily score worlds gave identical tool results even though the right answers were `[1]` and `[]`. A client restricted to that result cannot tell which input occurred. This claim applies to the tested tools and those inputs. Access to the original via another authorized route changes what is possible.

To inspect the relevant implementation after installation, see `formatResults` in `node_modules/tavily-mcp/build/index.js` from version 0.2.22. It emits a result's own ID when present. The top-level search request ID and each numeric score are separate fields. The package test exercises the behavior independently of that code inspection.

## Reading the exports

The [comparison directory](../reports/comparison/) contains per-attempt CSV files, the complete derived results and an offline HTML inspector. In the CSV and JSON files, `inference`, `service`, `total` on inventory jobs, `charge`, `delta`, `probeCost` and `queueCost` use integer billionths of a US dollar. The explicit `usd` column is in dollars. Queue `total` counts hits. Times use milliseconds and queue positions start at one. In the field audit, each array runs in the order upstream, direct rendering, native result and delivered MCP view.

The cost for one additional supported queue is the extra inference cost of all seven enhanced handoffs divided by the increase in completed handoffs. This local comparison assigns no cost to storing or opening records. The sliders in the HTML report vary the cost of unresolved work and duplicate fetches independently. Neither assumption enters a published pass rate.

## Controls at the request boundary

An offline script submits equivalent provider-specific filters through a direct tool and each advertised search schema. It includes domain and absolute date controls only when exposed. The test checks each exact value in the outgoing POST. Provider definitions of date boundaries may differ. This test does not run the search index or evaluate filtering precision. A missing field means that route is unavailable through the tested schema. Another tool on the same server may offer it.

The parameter definitions come from [Exa](https://exa.ai/docs/reference/search), [Firecrawl](https://docs.firecrawl.dev/features/search), [Tavily](https://docs.tavily.com/documentation/api-reference/endpoint/search) and [Perplexity](https://docs.perplexity.ai/api-reference/search-post). The tested Firecrawl route uses the documented custom range in `tbs`. Relative recency alone cannot represent an arbitrary past interval.

## Recovery and value

The late checkpoint follows four committed search/fetch pairs. Every case still needs a fifth record. The full condition includes all previous exchanges. The cleared condition has the same objective and workspace without their contents or identifiers in context. The recovery interface adds overview, history and exact reopening to search and fetch. It supplies no recommended answer. The trial uses an in-process MCP transport. A local deterministic replay verifies every observed document and receipt. Repeated fetch attempts count even when a one-shot source rejects them. Reopens are reported separately. The two designs have identical source lifetimes within each comparison.

The compaction penalty for an interface is its full-history pass fraction minus its cleared-history fraction. The benefit of recovery is the basic penalty less the recovery penalty. The break-even calculation holds completion fixed and charges only measured inference plus a hypothetical marginal fee on each avoided duplicate fetch. It assigns no savings to avoided searches. Real deployments must price storage, retrieval, time, review and residual risk as well. Keep these scenarios separate from metered fees.

## Running another batch

The plans below print their schedule and available reserve without reading credentials.

```sh
node src/comparison/controlled.ts plan audit1
node src/comparison/controlled.ts plan repeatable
node src/comparison/live.ts plan 1
node src/comparison/queue.ts plan
```

For paid replication, use fresh labels. The controlled runs require OPENAI_API_KEY. A live run also requires EXA_API_KEY, FIRECRAWL_API_KEY, TAVILY_API_KEY and PERPLEXITY_API_KEY. Supply them in the environment or append `--project YOUR_PROJECT` to read secret version 1 with Application Default Credentials. These commands **incur charges**. Each starts sequentially on the same ledger. Provide a fresh, private output path with `--out` to export a packet.

```sh
node src/comparison/controlled.ts run audit1 --label check-audit --live
node src/comparison/controlled.ts run repeatable --label check-repeatable --live
node src/comparison/controlled.ts run oneshot --label check-oneshot --live
node src/comparison/live.ts run 1 --label check-first --live
node src/comparison/controlled.ts run audit2 --label check-reversed --live
node src/comparison/live.ts run 2 --label check-second --live
```

The same commands with `export` in place of `run` and no `--live` verify completed records in the local ledger. Live output includes a private MCPJam SDK evaluation per attempt. The original account's historical and queue experiments depend on its earlier private captures, deliberately excluded from this release. The synthetic test exercises the same omission mechanism in a new checkout.

```sh
node src/comparison/historical.ts private
node src/comparison/observed.ts private
node src/comparison/queue.ts run --label queue-replication --live
```

The first two commands require the original capture directory and incur no charges. The third also requires model access and bills inference. The [spending and transport rules](terra.md#limits-and-money) are unchanged. Budget stops are incomplete trials. Keep the existing ledger and any outstanding holds. A full $3.265 reservation per generation protects the native maximum. Most calls settle for much less. Published charges use recorded usage and pinned reference rates, including estimated service charges where usage was absent. They are not account invoices.
