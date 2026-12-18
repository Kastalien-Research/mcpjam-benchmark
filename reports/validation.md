# What another developer can verify

[Run it](../docs/reproduction.md) · [Evidence index](../evidence/index.json) · [Recorded metrics](metrics.csv) · [Regression checks](../test/evidence.test.ts)

**The first run met the technical target.** A separate checkout used new model calls, a fresh service capture and both API and MCP paths. The 30 assignments and capture consumed **$0.19613** at recorded rates. The configured ceiling for that procedure is **$3.9954**. Once dependencies are installed, reproducing the saved grades costs zero in model and search calls.

## Fresh execution

The separate checkout of `0662c41` installed from the lockfile with lifecycle scripts disabled, ran offline checks and then executed `validation` with seed `fresh-1`. The only shared run file was the spend ledger for the development cap. It used the same machine and accounts. This checks reproducibility by the author. Independent execution by a different maintainer remains open.

| Component | Fresh strict result | Cost in USD | What changed |
|---|---:|---:|---|
| Live, both snapshots | 7/8 | 0.14164 | 4.1 mini through the API confused a supersession notice with installer availability again. All four newer-model live assignments passed. |
| Controlled recovery | 15/16 | 0.03598 | All values were correct. A cleared A0 Rill answer added policy evidence to its revision and approval fields. Both interfaces again made 15 duplicate fetch attempts with cleared history. |
| Frozen response | 4/6 complete triples | 0.01151 | All opening and control answers passed. Both compact-only detail answers had correct values without supporting text. Full and reopenable details passed on both models. |
| New source capture | Valid | 0.00700 | The capture has a different response hash and satisfies the same retained and omitted fact checks. |

The [fresh evidence](../evidence/independent.json) stays outside the primary estimates. The two compact-only guesses show why the apparent difference between models on unsupported answers is unstable. The Rill failure also deserves review. Policy explains how to choose a signed approval but does not supply its code or revision. Edition 2 still rejects it as an extra citation on those fields. We kept that failure. Before wider use, have another reviewer classify supporting, redundant and actively misleading additions separately.

## Cost ledger

Every model request uses provider-reported token counts and the [pinned rates](../src/budget.ts). Every upstream Exa call in this study returned a cost. The two $0.007 captures are included here and in the archive index. They do not appear as model trials in the CSV. Values in this table are rounded after aggregation.

| Evidence group | Assignments | Inference calls | Exa calls | Inference USD | Exa USD | Total USD |
|---|---:|---:|---:|---:|---:|---:|
| A · Lumen smoke check | 1 | 3 | 0 | 0.002320 | 0 | 0.002320 |
| B · Initial live pairs | 4 | 13 | 10 | 0.027674 | 0.058 | 0.085674 |
| C · Four recovery cells on four families | 16 | 48 | 0 | 0.040792 | 0 | 0.040792 |
| D · Live matched blocks | 24 | 122 | 62 | 0.124790 | 0.304 | 0.428790 |
| D · Omission blocks and capture | 18 | 62 | 1 | 0.028862 | 0.007 | 0.035862 |
| Recovery discovery cue | 32 | 108 | 0 | 0.076786 | 0 | 0.076786 |
| One-shot stress | 32 | 142 | 0 | 0.105024 | 0 | 0.105024 |
| API description | 12 | 128 | 47 | 0.098081 | 0.146 | 0.244081 |
| Fresh execution and capture | 30 | 112 | 29 | 0.093131 | 0.103 | 0.196131 |
| Passage references | 24 | 24 | 0 | 0.039693 | 0 | 0.039693 |
| **Total** | **193** | **762** | **149** | **0.637152** | **0.618** | **1.255152** |

The budget journal settled every reservation. The first development call sequence cost $0.00232, below the $5 first-batch cap. Development consumed $1.25515165 of the $25 ceiling, including failed answers. At 1,188,644 input tokens, 408,064 cached, and 51,837 generated tokens, using uncached rates throughout would have cost **$1.50237** including search. The fresh execution alone would have cost **$0.23137** including its capture at uncached rates. These are usage-based estimates. Credits, account-specific discounts, taxes, external infrastructure, development time and human verification are outside the ledger. Cash paid and credit balances were not measured.

## Evidence boundaries

The archive holds 21 completed batches. Each of 24 omission assignments contributes three separately costed rows to the [CSV](metrics.csv). All other assignments contribute one. The 241 rows include failures. Retrieving a valid tool result does not imply a correct answer. The local MCPJam SDK export was generated for each scored episode and checked against the original verdict, including wrong answers. No hosted upload was performed.

The saved files let a reviewer regrade specific claims, follow recorded supporting excerpts through the pipeline, check the original and revised recovery rubric and reproduce the CSV. The [evidence guide](../docs/reproduction.md#evidence-and-privacy) describes what requires private recordings. Rerunning live draws new samples. No exact agreement with a previous model answer, search result, latency or cache hit is assumed.

## Decision after the pilot

The proposed [end-to-end comparison](passages.md) now has a separate [replication guide](../docs/passages-reproduction.md). The ledger totals above cover the original pilot only.

The runner can already separate missing retrieval, dropped evidence, incorrect attribution, failure to discover saved work and lack of further progress. Keep those outcomes separate. Combining them now would hard-code the relative value of two public lookup questions and four synthetic tasks.

The most useful next test is end-to-end passage references on new jobs with competing source versions. Include genuinely unavailable evidence, tasks with more than one qualifying result and a known coverage denominator. Compare correct supported completion, wrong source bindings, omissions, extra work and cost with and without references under a fixed host. Decide the trade-offs using blind paired judgments after choosing the intended work distribution. A provider ranking and a release score remain open.
