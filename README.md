# Web search through MCP

**What can an agent still verify when the question changes, and what does it cost to get there?** This benchmark compares each search server with its own service's API. It gives GPT-6.1 Terra the same research objective and permissions on both paths. It also holds search responses fixed so a missing field can be traced to a particular interface.

[Four-page brief](reports/comparison/brief.pdf) · [Interactive report](reports/comparison/index.html) · [Results and trial data](reports/comparison/README.md) · [Reproduction guide](docs/comparison.md) · [Experiment plan](docs/comparison-plan.md)

## What changed the outcome?

**Two different Tavily responses required different decisions but produced the same MCP reply.** In a local fixture, we changed only the first score from 0.8010035 to 0.7810035. At a 0.79 review threshold, the correct queue went from one result to none. The serialized native tool result and the entire host presentation stayed identical. No model could distinguish the two from that reply alone. Changing a URL did change both views.

We also tested all seven saved Tavily lists with multiple hits from our earlier pilot. Each job asked Terra for the exact positions to review using the original scores. The list itself stayed fixed. New searches were disallowed.

| View of the same search | Correct count and receipt | Supported queue | Abstentions |
|---|---:|---:|---:|
| Direct API rendering | 7/7 | 7/7 | 0 |
| Native MCP | 7/7 | 0/7 | 7 |
| MCP with an experimental tool to reopen the original | 7/7 | 7/7 | 0 |

Terra appropriately abstained whenever the scores were unavailable. The enhanced path added about **$0.00448 per recovered decision** in inference over native MCP. It uses a benchmark-provided tool. Storage and access costs are additional. This [targeted diagnostic](docs/queue-plan.md) tests a known omission and a hypothetical review rule. It cannot tell us how frequently customers need those scores.

## What happened on each server?

All 16 live attempts passed a two-stage inventory audit with six supported claims and two correct decisions each. The second run reversed which path went first. Below, costs are per completed live job. The last column comes from separate checks that hold inputs fixed.

| Report | Mean API cost | Mean MCP cost | What the interface preserved |
|---|---:|---:|---|
| [Exa](reports/comparison/exa.md) | $0.05535 | $0.02812 | Advanced search retained 4/4 search IDs and forwarded both filters. Basic search retained 0/12 IDs and exposed neither filter. |
| [Firecrawl](reports/comparison/firecrawl.md) | $0.03815 | $0.04600 | All eight search IDs survived, including four empty replies. |
| [Tavily](reports/comparison/tavily.md) | $0.04731 | $0.08137 | All 66 result URLs survived. None of their scores did. |
| [Perplexity](reports/comparison/perplexity.md) | $0.03579 | $0.03062 | All 36 URLs survived. The package omitted all 17 search IDs and lacked the tested absolute date controls. |

**Before the first search**, MCP added 846 input tokens on Exa, 2,261 on Firecrawl, 470 on Tavily and 1,053 on Perplexity. Each difference repeated exactly in [ten pairs per service](reports/comparison/openings.csv), including the earlier pilot. Only the tools differed within each opening request. These numbers depend on the installed menus and the host's direct API descriptions.

The live cost difference changed sign across orders on two services. Removing one Tavily pair would change the sign of the pooled cost difference. We kept it. These eight pairs repeat one case and cannot support a provider ranking.

A separate **recovery experiment** resumed four interrupted investigations under two source lifetimes. With history cleared, adding history tools and exact reopening saved 15 duplicate fetches on repeatable sources. On one-shot sources the basic design completed 0/4 and the recovery design 4/4. Both are controlled designs, independent of the provider results.

The extension ran **99 Terra sessions** on 18 December 2026 for **$1.0382** at recorded reference rates. That includes $0.7254 in live work and $0.3128 for the controlled trials and saved handoffs. Thirty of 62 live operations used estimated service charges. See the [batch ledger](reports/comparison/batches.csv), [all live attempts](reports/comparison/inventory.csv), [citations](reports/comparison/claims.csv) and [model and pricing assumptions](docs/terra.md#limits-and-money).

## Verify without credentials

Use Node.js 24.12 or later. Install once, then run the checks without model calls or search charges. The package tests use loopback sockets. Download the HTML file to explore it locally.

```sh
npm ci --ignore-scripts
npm run comparison:check
npm run comparison:contrast
npm run verify
```

- `comparison:check` regrades the published evidence, reconciles costs and checks the generated reports.
- `comparison:contrast` runs the one-field changes against five real tools from the four pinned packages. In its table, `true` means the output **changed**. Use `npm run comparison:packages` to also repeat the support and filter fixtures.
- `verify` runs the complete test suite and replays the current and earlier experiments. The [guide](docs/comparison.md) explains the limits of reproducing captured responses without private account records.
- To preview the new live inventory schedule, run `node src/comparison/live.ts plan 1`. See [running another batch](docs/comparison.md#running-another-batch) for paid replication and budget controls.

## Architecture and earlier evidence

The model receives structured tasks, a persistent code workspace and access to one service. The host keeps native replies intact, attaches references to actual passages and verifies strict JSON submissions against evidence delivered before each decision. The observer can inspect both sides of the interface. The model can only use its assigned side. [Live sessions](src/comparison/live.ts) produce local MCPJam SDK evaluations. Private responses and exports stay under the ignored `runs/` directory.

The [32-pair Terra pilot](reports/terra/README.md) passed 27/32 per path under its original evidence checker and 32/32 per path under the [expanded rule](docs/terra-review.md). A separate [replay of eight earlier questions](reports/comparison/history.csv) checked the same 200 saved calls through both current views. Each retained all 184 target facts recognized upstream. That checks evidence availability only. The [archived studies](CALIBRATION.md) retain their original models, host limits and grading policies. Their scores remain excluded from current claims.
