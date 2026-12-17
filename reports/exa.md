# Exa search through MCP and the API

[Reproduce](../docs/reproduction.md) · [Protocol](../docs/protocol.md) · [Grader](../docs/grading.md) · [Trial data](metrics.csv) · December 17, 2026

**For this configuration, the engineering opportunity is to keep each passage attached to its source.** In all twelve repeated MCP jobs, every required fact reached the model along with its official URL. Two jobs still failed. One answer exceeded the quote limit. Another paired the right sentence with the wrong page. Direct API use produced a similar attribution failure. A [separate test of passage IDs](references.md) shows a way to reduce the amount of evidence the model has to regenerate.

## What was compared

One account, one gateway and two isolated workspaces. The API arm used a documented synchronous HTTP bridge in a persistent QuickJS session. The MCP arm used the published [Exa 3.5.1 stdio server](https://www.npmjs.com/package/exa-mcp-server/v/3.5.1) with basic search, advanced search and fetch. It could also compute over its own replies. It had no API fallback. The [protocol](../docs/protocol.md#live-exa-comparison) specifies search features, permission limits, token budgets and differences in presentation. We did not test a hosted server, the separately priced research agent or a Code Mode MCP configuration.

| Job | Required evidence | What the job tests |
|---|---|---|
| Node.js | The [24.11.0 release heading](https://nodejs.org/en/blog/release/v24.11.0) gives October 28, 2025 and Krypton. | Find and cite two values in one passage. |
| CPython | [3.12.11](https://www.python.org/downloads/release/python-31211/) gives June 3, 2025. After the first submission, a request for binaries makes its installer notice decisive. That notice identifies 3.12.10. [The earlier page](https://www.python.org/downloads/release/python-31210/) gives April 8, 2025. | Retain the original authority, respond to a changed requirement and cross to another revision. |

Each job passes once or fails once. The Python job needs all three fields across both submissions. A later discovery cannot repair earlier support. These are deliberately small, public, answerable development tasks. The follow-up was hidden from the agent at first. We have no evidence it was unexpected by the server authors.

## First live batch · B

[Four assignments](../evidence/b-initial.json) with GPT-5.4 mini produced two pairs where both paths passed. Both used the installer notice from the first stage and obtained the earlier release date. The direct path used 15,498 input tokens and cost $0.03915. MCP used 32,988 and cost $0.04653. One pair per task established feasibility. We kept these outcomes separate from all later blocks.

## Three matched blocks · D

Run `npm run replay -- --summary d-live-1 d-live-2 d-live-3` for the paired results, costs and disagreements below.

We ran each model, job and path once in each [first](../evidence/d-live-1.json), [second](../evidence/d-live-2.json) and [third](../evidence/d-live-3.json) block. The order varied within a job. Each row below contains six assignments, three per job. The snapshots were `gpt-4.1-mini-2025-04-14` and `gpt-5.4-mini-2026-03-17`.

| Snapshot | Path | Node.js strict | Python strict | All values right | Strict | Supported fields |
|---|---|---:|---:|---:|---:|---:|
| 4.1 mini | API | 2/3 | 1/3 | 3/6 | 3/6 | 10/15 |
| 4.1 mini | MCP | 3/3 | 2/3 | 6/6 | 5/6 | 14/15 |
| 5.4 mini | API | 3/3 | 2/3 | 6/6 | 5/6 | 14/15 |
| 5.4 mini | MCP | 3/3 | 2/3 | 6/6 | 5/6 | 14/15 |

| Snapshot | Both pass | MCP only | API only | Neither | MCP minus API | API self-disagreement |
|---|---:|---:|---:|---:|---:|---:|
| 4.1 mini | 3 | 2 | 0 | 1 | +33.3 points | 4/6 |
| 5.4 mini | 4 | 1 | 1 | 0 | 0 points | 2/6 |

The relative difference shrank by 33.3 percentage points. The API completed two more jobs on the newer snapshot. MCP stayed at five. The tie conceals one loss and one gain on the Python task in different blocks. In block order the earlier model's Node results were both, both, MCP only. Its Python results were neither, MCP only, both. The newer model passed Node through both paths every time. Its Python results were MCP only, API only, both.

**Uncertainty.** There are two task clusters. Repeat disagreement compares the three possible pairs of API runs within each task. These pairs overlap. The earlier model disagreed with itself more often than the two interfaces disagreed with each other. One result in six moves a rate by 16.7 points. Estimating a population effect or a model trend would require many more distinct jobs. The [fixed-response experiment](omission.md) found no increase in the cost of omission between snapshots.

### What reached the agent

Each column counts the 15 required field instances across six jobs. The grader searches for each expected passage independently of the agent's answer, up to the submission that needs it. The last column applies the answer and citation rules.

| Snapshot | Path | In service output | In MCP reply | Shown with URL | Supported in submission |
|---|---|---:|---:|---:|---:|
| 4.1 mini | API | 10 | — | 10 | 10 |
| 4.1 mini | MCP | 15 | 15 | 15 | 14 |
| 5.4 mini | API | 15 | — | 15 | 14 |
| 5.4 mini | MCP | 15 | 15 | 15 | 14 |

All six strict failures are accounted for.

| Trial | What the trace shows |
|---|---|
| `d-live-1/python-api-old` | The decisive installer sentence was absent from the returned hits. The answer took a supersession notice as evidence of installer availability and also had invalid JSON. |
| `d-live-2/python-api-old` | The agent found the installer version, used up its service attempts and abstained on its date. |
| `d-live-3/node-api-old` | JavaScript printed invented release text twice without a service request. A self-printed heading fails the [evidence check](../test/live.test.ts) even with correct values. |
| `d-live-1/python-mcp-old` | A genuine quote included an extra sentence and exceeded the 24-word limit. Removing only that cap changes this verdict and no other. |
| `d-live-1/python-api-new` | The agent assigned the right version to the earlier page and gave a maintenance statement in place of the required installer notice. The original notice was in the first display. |
| `d-live-2/python-mcp-new` | The agent quoted the actual notice but assigned it to 3.12.10. The first displayed result identified 3.12.11 as the source. |

To inspect one case, run `npm run replay -- --example d-live-2/python-mcp-new`. In `e.proof.packet.stages[1]`, compare `available.installer_version` against `evidence.installer_version` and the submitted `answer`. The first identifies passages that were there. The second tracks matches for the submitted citation.

### Cost of all attempts

Totals include failures. Actions are tool calls exposed to the agent, including local code. Each underlying HTTP call counts separately. Local denials are excluded from Exa requests. Elapsed time excludes startup and includes model and tool waits.

| Snapshot | Path | Actions | Tool errors | Exa requests | Local denials | Input | Output | Seconds | USD | USD with no cache |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 4.1 mini | API | 56 | 21 | 19 | 8 | 108,648 | 4,842 | 119.56 | 0.12564 | 0.13021 |
| 4.1 mini | MCP | 9 | 0 | 9 | 0 | 43,926 | 1,262 | 37.92 | 0.06444 | 0.06659 |
| 5.4 mini | API | 16 | 0 | 16 | 0 | 38,619 | 1,832 | 30.80 | 0.11256 | 0.11921 |
| 5.4 mini | MCP | 18 | 0 | 18 | 0 | 64,278 | 2,056 | 35.38 | 0.12616 | 0.15346 |

The earlier model spent about $0.0612 less through MCP across six attempts and completed two more jobs. On the newer model MCP cost about $0.0136 more for the same number of strict completions. Looking only at pairs where both completed, the same directions hold. MCP cost $0.0321 versus $0.0505 over three earlier pairs and $0.0797 versus $0.0708 over four newer pairs. That subset favors easier cases.

The API catalogue occupied 1,580 serialized bytes including the reference. The MCP catalogue including the compute tool occupied 7,063. Model input includes schemas and repeated history, so a raw token difference cannot be assigned entirely to schemas. There was no host display truncation in these 24 attempts. Among 62 upstream requests, eight distinct path and JSON body combinations occurred more than once. All eight repeated groups returned the same ordered hit fingerprints. Different queries still obtained different material. This check cannot rule out live drift.

## Does the API host matter?

A separate experiment varied the [first sentence of the programming tool](../src/live/sandbox.ts) on 4.1 mini. The new wording emphasized synchronous syntax and real requests. We expected fewer script errors. Both descriptions ran on both jobs in [three](../evidence/host-1.json) [interleaved](../evidence/host-2.json) [blocks](../evidence/host-3.json). No MCP trials enter this table.

| Description | Strict | Values right | Tool errors | Exa requests | Local denials | In service / shown / required | Input | USD |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Original | 5/6 | 6/6 | 12 | 19 | 7 | 15 / 12 / 15 | 80,186 | 0.11345 |
| Guided | 1/6 | 3/6 | 24 | 28 | 36 | 12 / 2 / 15 | 150,725 | 0.13063 |

Both arms made a service request on every job. The prediction about script errors failed. Ten field instances were in the service output but lacked a passage and URL together in the guided display. The baseline also varied from 3/6 in the original live blocks to 5/6 here. We retained the original wording. The baseline includes the host's programming interface, which materially limits how much of this difference can be credited to Exa.

**Recommended next comparison.** Give both arms the same optional way to cite a previously displayed passage, bound to a specific observation and source version. Randomize that option on fresh multi-page tasks. Measure incorrect attribution, unsupported correct claims, coverage and total cost including indexing. Keep a separate test for discovery failures. The current live results give no reason to blame the deployed formatter for removing these passages.
