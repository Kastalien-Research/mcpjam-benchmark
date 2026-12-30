# Which hosted web search MCP server should I use?

This benchmark compares **Exa, Firecrawl, Parallel, Context.dev and Perplexity** with the same client and model in MCPJam Swarms. It asks how often each server helps an agent give a correct, complete, verifiable answer within the user's time limit, and how much each supported answer costs.

The assistant chooses how to use the assigned server. A single cited synthesis, a research job and several individual page reads earn the same credit for the same answer. The [permission review](docs/diagnostics.md#authenticated-connections) separates those capabilities from unrelated actions such as changing account settings.

**Status** · The runner supports a [single sample goal](docs/run.md#stage-and-launch-a-sample), the three-goal sample and the full study. [Endpoint checks](docs/diagnostics.md) cover connectivity only. There is no provider ranking yet.

| Workload | Typical decision | Goals | Proposed budget |
| --- | --- | ---: | --- |
| Quick lookup | Can support resolve the ticket with one defensible answer? | 10 | 4 turns, 60 seconds |
| Research | Which options meet every constraint, and why? | 10 | 12 turns, 300 seconds |

The full study has 20 tasks across support, market analysis and product management. Each task runs once on each of five hosted endpoints, for 100 sessions per client and model. The independent sample uses three tasks and 15 sessions. Each task can run separately in a five-session batch. Report the two workloads separately. The clock scores observed time. It does not stop billable sessions.

- [Method and scoring](docs/method.md) covers correctness, source support, completeness, efficiency and comparisons on matched tasks.
- [Operator guide](docs/run.md) covers private setup, Google Cloud credentials, hosted environments, budgets, resumable launches and local grading.
- [Endpoint definitions](configs/providers.json) and [protocol](configs/protocol.json) pin the proposed comparison. All five environments must resolve before staging.

## Run locally

Use Node.js 24.12+ with npm. No package installation, Docker, hosted project or credentials are needed for these commands.

```sh
npm run doctor
npm run check
```

Open `runs/plan/review.html` to browse the tasks, `runs/synthetic/practice.html` to try grading, and `runs/synthetic/index.html` to inspect a comparison with five linked server reports. A clean checkout uses **fictional practice tasks**. Rehearsal results always use artificial judgments, even after importing the study. They say nothing about a service's performance.

## Operator handoff

All 20 evaluation prompts, 88 checks and the reference answers stay in a separate private handoff. This keeps the evaluation material out of search results. Save the handoff outside Git. Use the laptop note below or substitute the original private `MCPJam-Hosted.zip` path. Only its three case files are read.

```sh
npm run setup -- /path/to/MCPJam-Laptop.md
npm run doctor
npm run check
```

Expect the bank label `hosted v1`, **20 cases, 88 checks, 100 planned and 0 started**. The [native tool settings change the plan digest](docs/run.md#import-the-evaluation-tasks) while preserving the original private cases. Only the evaluation prompts and their cutoff dates go to simulated users. For live work, [configure Google Cloud Secret Manager](docs/run.md#load-credentials-from-google-cloud) and run `node src/cli.ts check-keys`. The runner reads the MCPJam key and five provider keys through gcloud. Hosted sessions use encrypted provider connections saved in the private MCPJam project. The runner checks for changed versions before staging and launch.

The [earlier API comparison](https://github.com/Kastalien-Research/mcpjam-benchmark/tree/217863d760d8edfbe989191ed6eab45d56d045c3) remains available with its original data and reproduction instructions. Its results answer a different question and are excluded from this benchmark.
