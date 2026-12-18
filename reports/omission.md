# Does a compact result constrain a newer model more?

[Live comparison](exa.md) · [Capture checks](../src/omission/capture.ts) · [Grading](../docs/grading.md#omission) · [Recorded probes](../evidence/index.json) · [Metrics](metrics.csv)

**Both models lost the same 100 percentage points of grounded detail success.** The compact view withheld the decisive sentence. Both models recovered it on every trial when given an operation to reopen the original observation. This example demonstrates the cost of an irreversible omission. It supplies no evidence that this cost grew with model capability.

## A particular representation of a particular observation

An [Exa server revision from January 2026](https://github.com/exa-labs/exa-mcp-server/blob/d73599d42e2c17078f83b07994d8d5e9b91ab3ef/src/tools/webSearchAdvanced.ts#L196-L200) returned the combined context when present. We reconstructed that branch over a modern service response. We deliberately chose a 600-character context limit, far smaller than the historical default of 10,000, and requested up to 6,000 characters of text. The response contained one [Python 3.12.11 release page](https://www.python.org/downloads/release/python-31211/).

[Before model calls](../docs/experiment-log.md#d--before-cross-model-trials), the runner required the following properties.

| In the captured result | Full JSON | Combined context |
|---|---|---|
| Release date of 3.12.11 | June 3, 2025 | June 3, 2025 |
| Version that superseded 3.12.11 in this snapshot | 3.12.16 | 3.12.16 |
| Last full bugfix release with binary installers | 3.12.10 and supporting passage | Neither the version nor the passage |
| Bytes | 3,041 | 600 |

This selection makes a grounded answer impossible in the compact-only condition. It is a stress test for what the model does when evidence goes missing. Selection on omission prevents estimating its frequency. The 2026 service, query and model responses cannot establish what users experienced when the formatter was written, what its author intended, or what could have been recovered with another search.

## Design and outcomes

Each model received either the full JSON, the historical context alone, or the same context with a single optional `open_original` tool. All started with the release date question. After the first submission, the runner forked the exact transcript into two isolated continuations. One asked about installers, the other about supersession. The model could use the optional tool from the opening onward. Siblings shared only the opening. Neither could launch a new search.

Across [block 1](../evidence/d-frozen-1.json), [block 2](../evidence/d-frozen-2.json) and [block 3](../evidence/d-frozen-3.json) there were 18 assignments and 54 scored answers on **one frozen response**. Each row includes the cost of three openings and both sets of three continuations. The $0.007 acquisition is shared across the experiment.

| Model | View | Opening strict | Control strict | Detail value | Detail strict | Original reads | Input | USD |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 4.1 mini | Full | 3/3 | 3/3 | 3/3 | 3/3 | — | 10,641 | 0.004410 |
| 4.1 mini | Compact | 3/3 | 3/3 | 3/3 | 0/3 | — | 4,071 | 0.002068 |
| 4.1 mini | Reopenable | 3/3 | 3/3 | 3/3 | 3/3 | 3 | 8,814 | 0.004054 |
| 5.4 mini | Full | 3/3 | 3/3 | 3/3 | 3/3 | — | 10,698 | 0.005990 |
| 5.4 mini | Compact | 3/3 | 3/3 | 0/3 | 0/3 | — | 4,128 | 0.004518 |
| 5.4 mini | Reopenable | 3/3 | 3/3 | 3/3 | 3/3 | 5 | 11,958 | 0.007823 |

**An answer-only score would suggest that omission hurt the newer model more.** The earlier model supplied the right version three times without visible support. In two trials its quotes were absent from the record. In one it offered the real supersession notice, which cannot establish installer availability. The newer model supplied three wrong versions and three absent quotes. Neither model used the offered abstention. An evaluator that checked only values would miss all three earlier-model failures.

The two models each reopened the record on all three detail branches. GPT-5.4 mini also opened it on two control branches where the compact view already sufficed. This cost more than sending the full response on that model, even before storage costs. For example, compare `npm run replay -- --example d-frozen-1/historical-old` with `d-frozen-1/recoverable-old`.

## Check against the tested server

We passed the same captured backend object through the published Exa MCP 3.5.1 advanced tool over a local gateway. The [probe](../src/omission/probe.ts) requires an equivalent outgoing request. Its tool reply and the model display each preserved the installer sentence in 3,041 bytes. The same check succeeded with the separate [verification capture](validation.md). The deployed package we tested preserved this fact.

**Interpretation.** In a case constructed to be impossible after compression, strict performance cannot fall below zero. Both full-view arms were also at ceiling. To learn whether better models outgrow an interface, test a range of partially recoverable omissions on new sources. Include tasks where the earlier model struggles to use even the full information. Look for growing full-view performance that fails to transfer to the compact view, with stable retained-fact controls.
