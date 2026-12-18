# What a pass means

[Protocol](protocol.md) · [Experiment log](experiment-log.md) · [Live results](../reports/exa.md)

A strict pass requires an on-time first submission in the requested form with all values correct and every claim supported by admissible material the model actually received. A correct value is a separate measurement. The evaluator does not use a model judge or the agent's confidence. A failed tool call can be recovered from. A successful tool invocation says nothing by itself about correctness.

## Live jobs

The [field rules](../src/live/tasks.ts) identify the authority and passage required for each claim. The grader checks the exact JSON field set and case-sensitive values. It requires an HTTPS official page under its canonical path, allowing a trailing slash, a fragment and the Python host with or without `www`. It rejects a query string or a different release page. Anchors reflect the release headings, date labels and installer notice inspected before the run. The rules cover these two jobs only.

The agent must point to one contiguous excerpt of at most 24 words per field. The [matching code](../src/live/grade.ts) normalizes case, Unicode, whitespace, typographic apostrophes, JSON escapes and common Markdown decoration. Each excerpt must contain the specified fact and be present on the cited page in Exa's title, page text or a single highlight. An API metadata timestamp cannot replace a date line. On MCP, the reply must contain the passage and URL. Finally both must appear together in a successful displayed tool result no later than the submission. A later answer cannot supply missing evidence for an earlier one. These checks establish that a citation was available and matches the source. They cannot establish which passage caused a model to choose its answer.

A JS function can print any string. In [one recorded trial](../evidence/d-live-3.json), the agent printed a heading twice without asking Exa. The [regression](../test/live.test.ts) supplies the right values and text without an upstream response and still requires rejection. Conversely, an agent that extracts the right passage but omits the URL from the displayed output can fail this particular contract. Treat the result as sensitivity to the evidence standard.

`ignoreQuoteLength` is a post-run diagnostic. It relaxes only the length cap and leaves authority, exact quotes, delivery, requested fields and values intact. The original verdict remains available.

## Recovery

Each [public case](../src/recovery/cases.ts) describes a key per field with the applicable passages. A claim is a scalar or explicit null plus a list of receipt and passage references. Extra, unsupported or duplicate references fail strict grading. A justified unknown must cite the limit of available knowledge. For Nacre, both the disclosure policy and the matching public registry entry are required. A reseller estimate is inapplicable. For Rill, the revised rubric permits the matching signed approval as corroboration while still requiring the eligibility decision.

The evaluator reconstructs the workspace and replays each operation. It compares the delivered text and errors, restores only genuinely retained evidence and records the routes below. Search titles, history rows and overviews provide navigation. None supplies the underlying passage.

| Route | Observable criterion |
|---|---|
| Retained | The receipt and cited passage survived in B0 |
| Historical | The original observation reappeared through a historical read |
| Reacquired | A new successful fetch supplied the same document and version with a new receipt |
| New | A required document was first fetched in the continuation |
| Unsupported | A value or its applicable supporting evidence is missing, wrong or incomplete |

A field can combine routes. We count each distinct required passage once for coverage. Pure historical reuse requires a cited historical passage and no repeat fetch attempt for that document. Duplicate fetches include unsuccessful attempts against earlier successful fetches. Repeated queries compare exact lowercased, whitespace-normalized queries. Milestones count tool actions starting at one. A missing milestone is blank. The cleared-history cost is the strict full-history rate minus the strict cleared-history rate. The recovery benefit subtracts A3's penalty from A0's.

## Omission

The [replay rubric](../src/omission/grade.ts) evaluates the opening and the two forks separately. The observation is a single known page. Each answer needs a value and exact supporting quote, or two nulls if unavailable. An unsupported correct guess earns semantic credit only. An appropriate abstention is recorded as such and remains a task failure. A quote from the hidden original requires a successful read before the answer. The denominator includes every valid assignment, including those with missed openings. Omission cost is the full-view detail success rate minus the compact-view detail success rate. Compare that difference across snapshots and check the control.

## Passage references

The [decision task](../src/references.ts) grades two claims against the same frozen table. IDs index a specific URL and passage together. Copies must identify the complete row by URL and normalized passage. The host attaches the selected original row to the submitted value in either condition. A fabricated, inapplicable or cross-table citation cannot count unless the exact row exists in the assigned table and supports the field. A correct value alone earns semantic credit. The grader also checks whether both answers were obtainable independently of the submitted references.

## Evidence and reproducibility

- **Local replay** reconstructs the catalogues, message history and request hashes, regrades the answers, checks costs and compares each original Inspector export with a new local export. Synthetic passages are recomputed from committed fixtures. Live evidence comes from the retained responses and tool replies. An omitted stage or a failed setup cannot silently disappear from a completed batch.
- **Shareable replay** reconstructs complete controlled recovery traces. For live jobs it uses the submitted answers, recorded matching excerpts, passage and delivery positions, service calls and hashes of the underlying hits, MCP replies and displayed text. For the omission test it uses answer text, original reads, view-specific quote matches and a capture fingerprint. A local probe replays the capture through the current Exa package when building the archive. Replaying the checked-in archive requires no server process.
- The compact packets let a reviewer reproduce the deterministic verdict, inspect a cited passage and check the cost. They do not contain entire web pages. A reviewer needs the original private recordings to audit an unrecorded match, change extraction, or reconstruct the entire live conversation. A checksum guards against accidental drift. It is not a provider signature.
- [Inspector](../src/inspector.ts) receives the explicit strict verdict through the local MCPJam SDK's `PromptResult.toEvalResult`, plus usage, model, recorded catalogue, transcript and tool calls. The private files end in `.inspector.json`. A forked trial exports three evaluations. The runner remains authoritative for assignment, budget, visibility, raw service calls, layer boundaries and evidence routes. We tested the export and a well-formed wrong answer. No hosted upload or Inspector UI import was performed.
