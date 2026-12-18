# Archived development studies

> These experiments remain reproducible for comparison with older runner versions. Their host, budget and grading policies differ from the [current Terra pilot](README.md). Do not pool the scores or treat the differences as isolated server effects.

**What does a search MCP server add over using the same service's API?** Give an agent the same research job, permissions and budget through each path. Check whether it returns the right answers with evidence a recipient can verify. Count what it costs to get there.

## Firecrawl after measuring before a stop

**The earlier 6–1 gap did not repeat.** On the same four questions in a new run, the API passed 6/12 and MCP passed 5/12. On eight fresh questions in both orders, the API passed 6/16 and MCP passed 9/16. Two MCP gains came from measuring actual input before refusing a turn. Both were on Python 3.12. Omitting Python leaves a tie.

[Read the results](reports/measured.md) · [Compare rules offline](reports/measured.html) · [Inspect all 156 attempts](reports/measured.csv) · [See the plan](docs/measured-plan.md) · [Review interruptions](docs/measured-deviations.md) · [Reproduce](docs/measured-reproduction.md)

| Fresh questions | API | MCP | API only | MCP only |
|---|---:|---:|---:|---:|
| Exa | 9/16 | 9/16 | 3 | 3 |
| Firecrawl | 6/16 | 9/16 | 2 | 5 |
| Perplexity | 11/16 | 6/16 | 5 | 0 |
| Tavily | 6/16 | 7/16 | 3 | 4 |

Use Node.js 24.12 or newer. These commands verify the public evidence without credentials or paid calls. Open the HTML file locally to inspect individual pairs and switch the two grading rules independently.

```sh
npm ci --ignore-scripts
npm run verify
npm run measured:replay -- --explain ma-python312-1/firecrawl-python312-mcp
```

## Earlier comparison of four servers, 48 matched pairs

These are frozen historical scores. The [literal quotation audit](reports/measured.md#rechecking-the-earlier-study) rescued 11 claims and one additional Tavily API pass in that comparison.

[Read the findings](reports/services.md) · [Change task weights offline](reports/services-mix.html) · [Reproduce the experiment](docs/services-reproduction.md) · [Inspect individual attempts](reports/services.csv)

The agent delivered a fully supported answer on 24 of 48 API attempts and 17 of 48 MCP attempts. Our runner declined 17 model requests that would have fit the actual token budget. In a separate test, one more model turn at those exact stopping points recovered five MCP jobs and one API job without another search. That brings the comparison to 25 and 22. These are four repeated development questions on one host.

| Server report | API passes | MCP passes | A finding worth investigating |
|---|---:|---:|---|
| [Exa](reports/services/exa.md) | 9/12 | 7/12 | Binding a quotation to the right release and document type |
| [Firecrawl](reports/services/firecrawl.md) | 6/12 | 1/12 | Early host stops and incorrect date cutoffs after verified citations |
| [Tavily](reports/services/tavily.md) | 2/12 | 4/12 | Two gains on a domain-restricted task and a recurring gap in extracts |
| [Perplexity](reports/services/perplexity.md) | 7/12 | 5/12 | A long text field can push the source URL past the display limit |

Use Node.js 24.12 or newer. No credentials or paid calls are needed for these checks. Open the HTML report locally for interactive controls.

```sh
npm ci --ignore-scripts
npm run verify
npm run services:replay -- --explain sv-audits-r1/firecrawl-registry-mcp
npm run services:continue
npm run services -- plan check --seed validation-2
```

The clean installation ran the separate 16-attempt check for $0.3569 including reservations, with a $2.848 ceiling. The [experimental plan](docs/services-plan.md) records every pilot, policy correction and exclusion. The [delivery audit](reports/passages.md#delivery-correction-from-the-four-service-pilot) corrects the earlier distinction between evidence a host prepared and evidence a model actually received.

## Can the agent point to evidence instead of copying it?

**All 127 passage IDs submitted under requested fields resolved in the primary study. Only 112 of those fields passed.** On eight research jobs repeated three times, the reference condition used about a third fewer output tokens. Grounded completion went from 12/24 to 11/24 on the API and from 12/24 to 9/24 on MCP. Model cost rose on both paths. Search charges moved in the other direction. The small API gap in completion reverses when a missing outer field name is tolerated.

Start with the [full result](reports/passages.md), [matched tables](reports/passages-tables.md) or [replication guide](docs/passages-reproduction.md). After the installation below, these commands explain one case where every claim was supported and the decision was wrong, then preview a 24-attempt check. Both are free.

```sh
npm run passages:replay -- --explain flow-r1a/ballot-api-point
npm run passages -- plan small
```

`npm run passages:replay` verifies 240 assignments in 11 batches, separately from the original pilot below. The [fresh 24-attempt check](reports/passages.md#replication-and-spending) used $0.5844 with a $3.792 ceiling. The [optional review command](docs/passages-reproduction.md#review-outcomes-with-the-labels-hidden) hides interface names and scores.

## Inspect an earlier Exa failure

Use Node.js 24.12 or newer and npm. After installing dependencies the checks need no API keys. The tests run a local MCP server against a loopback fixture.

```sh
npm ci --ignore-scripts
npm run verify
npm run replay -- --explain d-live-2/python-mcp-new
npm run replay -- --summary d-live-1 d-live-2 d-live-3
```

In this job the agent identified the last Python 3.12 version with binary installers. It even reproduced the correct sentence. **It cited the wrong page.** The trace shows that the right page and passage had reached the model on its first tool call. The [Exa report](reports/exa.md#what-reached-the-agent) walks through the failure.

`npm run replay` alone verifies the saved grades and costs. Expect 193 assignments in 21 batches. [The CSV](reports/metrics.csv) has 241 rows because each omission experiment scores an opening and two independent follow-ups. The [reproduction guide](docs/reproduction.md) explains the commands, fields and evidence limits.

## Original pilot

| Test | Result | Read more |
|---|---|---|
| A · Controlled start | A real model reused earlier evidence and found a missing dispatch record on its first attempt. | [Trace](evidence/a-lumen.json) |
| B · Live search | Both paths passed both initial tasks. | [Exa report](reports/exa.md) |
| C · Cleared history | Both interfaces repeated 15 fetches over four jobs. A later one-sentence cue reduced duplicate fetches from 29 to zero on eight repeatable jobs. Results were mixed when records disappeared. | [Recovery report](reports/recovery.md) |
| D · Model snapshots | In three matched blocks, MCP passed 5/6 and API 3/6 on GPT-4.1 mini. Both passed 5/6 on GPT-5.4 mini, with one win each. | [Matched outcomes](reports/exa.md#three-matched-blocks--d) |
| D · Omission | The compact view lost all six grounded detail answers. Reopening the original restored all six. The tested Exa release preserved the passage. | [Omission report](reports/omission.md) |
| Evidence delivery | Selecting passage IDs cut output tokens from 1,362 to 654 on the same evidence tables. Only one pair differed in correctness. | [Reference experiment](reports/references.md) |

The original live comparison includes two distinct tasks. Repeats show variability within those jobs. The controlled results apply to their fixtures. The [decision log](docs/experiment-log.md) records predictions, changes, a grading correction and negative findings. The follow-up has its [own plan and change log](docs/passages-plan.md).

## Try the original Exa pilot

```sh
npm run bench -- plan quick
```

This prints the ceiling without reading credentials or calling a service. For the paid commands below, supply `OPENAI_API_KEY` and `EXA_API_KEY` in the process environment or use [Google Cloud Secret Manager](docs/reproduction.md#credentials). The quick check runs both live tasks on both paths and four Lumen continuations. It permits at most **$1.04** at pinned rates.

```sh
npm run bench -- run quick --seed pilot-2 --label my-check
npm run replay -- --local my-check
npm run replay -- --local my-check --summary
```

The [broader validation](docs/reproduction.md#repeat-the-validation) includes both models, four recovery cases and a new capture. It cost **$0.19613** in a fresh checkout, with a **$3.9954** configured ceiling. The [original pilot](reports/validation.md) used **$1.25515** across development runs at recorded rates. The [follow-up](reports/passages.md) reports its costs separately. Account credits and invoices were not inspected.

## How to evaluate a change

Read the [protocol](docs/protocol.md) and [grading rules](docs/grading.md). Pick the matching suite, change one feature and use a fresh label for each run. Compare joint passes, gains and losses before combining outcomes. Check the underlying service, MCP reply, model display and submitted citation before assigning a cause.

The TypeScript runner owns model input, hidden follow-ups, resource accounting, history and grading. It exports evaluations locally through [the MCPJam SDK](src/inspector.ts). Full traces and SDK exports stay under the ignored `runs/` directory. Checked-in evidence omits full web documents and credentials. [Verification and limits](reports/validation.md) describe what a reviewer can reproduce.
