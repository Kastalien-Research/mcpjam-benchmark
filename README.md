# MCPJam web search benchmark

**What does a search MCP server add over using the same service's API?** Give an agent the same research job, permissions and budget through each path. Check whether it returns the right answers with evidence a recipient can verify. Count what it costs to get there.

This first pilot compares Exa MCP 3.5.1 with Exa's API, tests interrupted research on a controlled server and isolates an information loss mechanism on a captured response. The tasks are development cases. No provider ranking or release score is implied.

## Start with a real failure

Use Node.js 24.12 or newer and npm. After installing dependencies the checks need no API keys. The tests run a local MCP server against a loopback fixture.

```sh
npm ci --ignore-scripts
npm run verify
npm run replay -- --explain d-live-2/python-mcp-new
npm run replay -- --summary d-live-1 d-live-2 d-live-3
```

In this job the agent identified the last Python 3.12 version with binary installers. It even reproduced the correct sentence. **It cited the wrong page.** The trace shows that the right page and passage had reached the model on its first tool call. The [Exa report](reports/exa.md#what-reached-the-agent) walks through the failure.

`npm run replay` alone verifies the saved grades and costs. Expect 193 assignments in 21 batches. [The CSV](reports/metrics.csv) has 241 rows because each omission experiment scores an opening and two independent follow-ups. The [reproduction guide](docs/reproduction.md) explains the commands, fields and evidence limits.

## What we learned

| Test | Result | Read more |
|---|---|---|
| A · Controlled start | A real model reused earlier evidence and found a missing dispatch record on its first attempt. | [Trace](evidence/a-lumen.json) |
| B · Live search | Both paths passed both initial tasks. | [Exa report](reports/exa.md) |
| C · Cleared history | Both interfaces repeated 15 fetches over four jobs. A later one-sentence cue reduced duplicate fetches from 29 to zero on eight repeatable jobs. Results were mixed when records disappeared. | [Recovery report](reports/recovery.md) |
| D · Model snapshots | In three matched blocks, MCP passed 5/6 and API 3/6 on GPT-4.1 mini. Both passed 5/6 on GPT-5.4 mini, with one win each. | [Matched outcomes](reports/exa.md#three-matched-blocks--d) |
| D · Omission | The compact view lost all six grounded detail answers. Reopening the original restored all six. The tested Exa release preserved the passage. | [Omission report](reports/omission.md) |
| Evidence delivery | Selecting passage IDs cut output tokens from 1,362 to 654 on the same evidence tables. Only one pair differed in correctness. | [Reference experiment](reports/references.md) |

The live comparison includes two distinct tasks. Repeats show variability within those jobs. The controlled results apply to their fixtures. The [decision log](docs/experiment-log.md) records predictions, changes, a grading correction and negative findings.

## Try a new run

```sh
npm run bench -- plan quick
```

This prints the ceiling without reading credentials or calling a service. For the paid commands below, supply `OPENAI_API_KEY` and `EXA_API_KEY` in the process environment or use [Google Cloud Secret Manager](docs/reproduction.md#credentials). The quick check runs both live tasks on both paths and four Lumen continuations. It permits at most **$1.04** at pinned rates.

```sh
npm run bench -- run quick --seed pilot-2 --label my-check
npm run replay -- --local my-check
npm run replay -- --local my-check --summary
```

The [broader validation](docs/reproduction.md#repeat-the-validation) includes both models, four recovery cases and a new capture. It cost **$0.19613** in a fresh checkout, with a **$3.9954** configured ceiling. [All development runs](reports/validation.md) together used **$1.25515** at recorded rates. Account credits and invoices were not inspected.

## How to evaluate a change

Read the [protocol](docs/protocol.md) and [grading rules](docs/grading.md). Pick the matching suite, change one feature and use a fresh label for each run. Compare joint passes, gains and losses before combining outcomes. Check the underlying service, MCP reply, model display and submitted citation before assigning a cause.

The TypeScript runner owns model input, hidden follow-ups, resource accounting, history and grading. It exports evaluations locally through [the MCPJam SDK](src/inspector.ts). Full traces and SDK exports stay under the ignored `runs/` directory. Checked-in evidence omits full web documents and credentials. [Verification and limits](reports/validation.md) describe what a reviewer can reproduce.
