# Can the agent point to evidence instead of regenerating it?

**Follow-up completed.** See [passage references inside full research jobs](passages.md) for the comparison against unmodified tool displays, including search, input cost and decision errors.

[Live failures](exa.md#what-reached-the-agent) · [Design record](../docs/experiment-log.md#passage-references--before-the-diagnostic) · [Code](../src/references.ts) · [Metrics](metrics.csv)

**Selecting passage IDs cut generated tokens by 52% while delivering the same evidence on every mutually successful pair.** The cost of the final decision fell by 10%. One copy lost the source binding. The difference in accuracy is too small to establish a reliability benefit.

## What changed

In two live CPython jobs the agent knew which release carried binary installers and had seen the evidence. It still cited the wrong page. This suggested an experiment on the last step between reading and delivery.

1. Take **all six** GPT-5.4 mini Python traces in the three matched blocks, including both failures and four successes. Each block supplies one API observation history and one MCP history.
2. Build a separate table of short passages for each trace. Scan only official Python release results that overlap with delivered text. Require the source URL and passage together, including in the server response where applicable. Split on lines and sentence boundaries, normalize common markup and deduplicate. The indexer consults neither answer key nor submitted answer. Assign a short content hash to each URL and passage pair and check for collisions.
3. Freeze the rows, ordering and IDs. Ask both models to resolve the same two fields in fresh requests with no search tools. In the copy arm, submit a value, URL and whole passage per field. In the reference arm, submit the value and passage ID. The host looks up the row. Both conditions see IDs and pay for the entire table.
4. Grade the resolved answer against the same required sentence, release date and authoritative pages. A copy must match a complete row after normalization. An unknown ID, a real ID for the wrong passage or a wrong value fails. The [tests](../test/references.test.ts) exercise these cases.

All six tables contained both required passages. [Block 1](../evidence/refs-1.json), [block 2](../evidence/refs-2.json) and [block 3](../evidence/refs-3.json) retained 25–80 passages per table. Each table was used in four assignments. The same six source histories are reused across models. This is a post hoc diagnostic on one question with two fields.

## Results

| Snapshot | Answer format | Strict | All values right | Input | Generated | Seconds | Inference USD |
|---|---|---:|---:|---:|---:|---:|---:|
| 4.1 mini | Copy | 6/6 | 6/6 | 16,366 | 750 | 9.48 | 0.007170 |
| 4.1 mini | ID | 6/6 | 6/6 | 16,384 | 384 | 6.31 | 0.006592 |
| 5.4 mini | Copy | 5/6 | 6/6 | 16,360 | 612 | 7.07 | 0.013728 |
| 5.4 mini | ID | 6/6 | 6/6 | 16,378 | 270 | 5.16 | 0.012203 |

There were 11 paired successes, one ID-only success and no copy-only successes or paired failures. Every mutually successful pair produced byte-identical serialized delivery objects after resolution. In `refs-2/api-copy-new`, the answer attached the correct sentence to the 3.12.10 page. The notice belongs to [3.12.11](https://www.python.org/downloads/release/python-31211/). The paired ID resolved to that page.

`npm run replay -- --example refs-2/api-copy-new` shows the unresolvable claim. Compare `refs-2/api-reference-new`. In the first, the claimed pair is absent from `matched` even though the correct pairing exists in `available`. The latter table is used only to evaluate answerability.

## What the savings buy

The two formats consumed 1,362 and 654 output tokens, respectively. The ID instruction cost 36 extra input tokens across 12 answers. Both groups recorded 3,840 cached tokens. Total cost decreased from $0.0208984 to $0.0187945, saving **$0.0021039**. Seconds cover model requests and exclude building or resolving the table.

In this sample, an ID feature adding an average of **241 uncached input tokens per job on 4.1 mini** or **339 on 5.4 mini** would use up the inference savings. These thresholds divide the savings within each model by six jobs and its uncached input price. Both arms already had the same index. A deployed system that ships a second copy of the evidence could easily spend more than it saves.

**Engineering hypothesis.** Return a short reference alongside a passage already being delivered. Bind it to a versioned observation and resolve it within the user's permitted workspace. Keep the original URL and text accessible to the reviewer. An ID only guarantees a binding after the model selects the correct record. It cannot make a weak source authoritative or find evidence that was never observed.

The next comparison should test references inside a complete research job against today's unmodified tool output, with repeated text across versions and genuinely missing evidence. Include generation, indexing, storage, lookup, any extra context and the work a human still has to do. The prototype's short identifiers are local to each table. They are unsuitable as permanent global addresses.
