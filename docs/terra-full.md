# Reproducing the eight-task research comparison

[Report](../reports/web-search/README.md) · [Schedule](terra-full-plan.md) · [Host and pricing](terra.md) · [Frozen evidence checks](terra-review.md) · [Study assignments](../src/services/schedule.ts)

## Verify the published run without credentials

Use Node.js 24.12 or newer from the repository root. After installation the following checks make no model or search requests.

```sh
npm ci --ignore-scripts
npm run research:check
```

The check reads the two archive indexes, verifies each batch and reconstructs each pair. It compares all 128 live assignments with the original research schedule by provider, task, round and path. It rejects omissions, additional assignments, duplicate traces and repeats in the same order. It checks model, protocol, package versions, evidence deadlines, policy flags, verdicts and costs. Finally it regenerates each HTML, CSV and Markdown file in memory and compares it with the published copy. The PDF is a print of the interactive report with both filters set to all and the original rule selected.

- The [combined PDF](../reports/web-search/full-report.pdf) contains the four-page brief followed by Exa, Firecrawl, Tavily and Perplexity starting on pages 5, 8, 11 and 14. Each server PDF prints its Markdown report with the next check on page two and the citation review on page three.
- Open [the report](../reports/web-search/index.html) locally. The filters select service and task or round. Choose an individual pair to see both prompts, all three submitted claims, evidence references, the decision and resource usage. The final method table always covers the entire sample.
- Open [the workload controls](../reports/web-search/services-mix.html) to vary task-family weights. Equal weights reproduce the aggregate. Each family averages its two tasks in both orders. Each service retains one quarter of the overall weight. The cost there is per attempt. The main report also divides total path cost by supported completions.
- `npm run research:report` writes the generated files again. `npm run verify` adds the contract tests and previous studies. The latter command uses local loopback sockets for package tests.

## What ran

The earlier [measured study](measured-plan.md) defines the eight research tasks and source pages. Its model outputs and calibration controls are excluded. The corrected run uses the same facts, decisions and authorities, with the [Terra questions and strict output schemas](../src/terra/protocol.ts). An opening answer is submitted before the follow-up is revealed. Both paths receive structured task input, a persistent JavaScript workspace, and the same service and read permissions. One path offers a documented POST client. The other offers the pinned MCP tools. The [host](terra.md#what-reaches-the-model) supplies references to actual passages in each path’s output.

| Task family | First four tasks | Remaining four tasks | What the follow-up requires |
|---|---|---|---|
| SQLite | 3.49 | 3.43 | Apply an inclusive date cutoff to three release logs |
| Node.js | 22 | 24 | Identify the LTS release after using a native domain allowlist |
| Python | 3.12 | 3.9 | Find a prior binary installer and calculate elapsed days |
| BLS | Employment | Prices | Verify noncollection and compute a change in percentage points |

The [first archive](../evidence/terra/index.json) contains seven live batches and a separate frozen transport control. The [second archive](../evidence/terra-full/index.json) contains eight live batches. The [batch ledger](../reports/web-search/batches.csv) lists the live records only. The first and second groups were collected at different times. Order alternated within a provider and task and reversed for the repeat. Each attempt used a fresh session. These data do not measure a change over time.

The primary rule requires the submitted values and decision to be correct, the agent to have selected qualifying evidence by each deadline, and any domain restriction to be met. The second rule admits the specific equivalent passages documented during the first 16 pairs. No additional alternatives were introduced for the remaining tasks. Both checks use the exact references that the agent selected. Support for an individual fact is separate from the availability of that fact anywhere in the response.

The [opening audit](../reports/web-search/openings.csv) reconstructs each first request from the original task and the [stored tool definitions](../evidence/comparison/overhead.json). It matches both request hashes, removes the tools and verifies that the remaining inputs are identical within each pair. The input difference therefore measures the tools presented by this host before retrieval.

For the delivery check, each successful service response obtained through MCP is also rendered as a direct result. The observer checks the same source fields on both paths using the expanded evidence rule. This holds the response fixed. It does not measure the counterfactual queries a live API client would make. Costs and completion on the two live paths include the agent’s own choices. The [inventory, recovery and field-loss diagnostics](../reports/comparison/README.md) have their own denominators.

## Inspect the evidence

The [attempt CSV](../reports/web-search/runs.csv) identifies the exact session and trace digest. Follow its batch in the [batch ledger](../reports/web-search/batches.csv) to the JSON packet. Each packet includes the two answers, selected source excerpts, usage, tool and request metadata, and the comparison of the same retrieved data. The source excerpts are compact. The public files allow a reader to reproduce grades and arithmetic. Independent inspection of complete private responses, encrypted reasoning or account billing requires the original records.

Private runs also produce local [MCPJam SDK evaluations](../src/terra/inspector.ts). The private replay checks each Inspector export and reconstructs model requests, tool delivery and ledger charges. To check one private batch locally, use `npm run terra -- replay --label LABEL`. The public bundle excludes credentials, raw outputs and private SDK exports.

## Repeat live research

The following command is a free preview. See [credentials and live execution](terra.md#repeat-a-small-live-comparison) before using `run --live`. Give every batch a new label. Maintain a single ledger. Retain all outstanding reservations.

```sh
npm run terra -- plan --providers exa,firecrawl,tavily,perplexity --tasks sqlite43 --round 1 --label repeat-sqlite43-r1
```

To reproduce the coverage, plan each of `sqlite49`, `node22`, `python312`, `employment`, `sqlite43`, `node24`, `python39` and `prices` in rounds 1 and 2. One task per batch allows for the full model reservation on every turn. Use the [batch list](../reports/web-search/batches.csv) for the original groupings. New results can vary with service, page and model behaviour.

The ordinary ceilings are $5 per batch and $25 cumulative exposure. The [approved extension](terra-full-plan.md) allowed $30 total exposure for the eight named completion batches only, including earlier work and outstanding holds. It does not change prompts, model capacity, the $3.265 generation reservation or any grade. Exceeding headroom interrupts collection. An interrupted run is never a completed research outcome.
