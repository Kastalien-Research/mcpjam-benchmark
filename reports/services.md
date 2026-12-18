# How much does the search interface change a research result?

> **Follow-up.** These are the original scores. A [literal-copy audit](measured.md#rechecking-the-earlier-study) adds one Tavily API pass. A [new paired experiment](measured.md) measures token use before refusing a turn and tests eight fresh questions.

**Our host stopped an agent 17 times even though the next request fit its token budget.** With those stops in place, the direct APIs delivered 24 usable answers in 48 attempts. The MCP servers delivered 17. Giving each stopped agent just the denied turn, without another search, brought the counts to 25 and 22. The measured gap narrowed from seven jobs to three.

The useful finding for server developers is where a job broke. Across the MCP attempts, we found **all 140 target passages returned by the services in the servers’ text replies**. Only 128 reached an actual model request in time. The agents submitted 96 correctly supported claims. Two agents supported every fact and still made a wrong decision.

[Interactive task weights](services-mix.html) · [Four service tables](services-tables.md) · [Individual jobs](services.csv) · [Plan and deviations](../docs/services-plan.md) · [Reproduction guide](../docs/services-reproduction.md) · [Evidence index](../evidence/services/index.json)

## Compare each server with its own API

The same model attempted four two-stage jobs three times per provider and path. Each pair shared a question, credentials for the underlying service, a budget and grading rules. A pass required both answers on the first submission, exact support tied to each required source, a correct decision, and any requested search restriction. The API agent could write JavaScript against the service. The MCP agent used the published tools and could inspect their responses in the same kind of workspace. No path could use the other for a fallback.

Each row below contains 12 pairs. The first four numeric columns partition those pairs. The last column is a separate sensitivity check on the same work. Click a service for its trace, costs and engineering recommendation.

| Service and package version | Both pass | API only | MCP only | Neither | Original API / MCP | With one more turn API / MCP |
|---|---:|---:|---:|---:|---:|---:|
| [Exa 3.5.1](services/exa.md) | 6 | 3 | 1 | 2 | 9 / 7 | 10 / 7 |
| [Firecrawl 3.43.0](services/firecrawl.md) | 1 | 5 | 0 | 6 | 6 / 1 | 6 / 4 |
| [Tavily 0.2.22](services/tavily.md) | 1 | 1 | 3 | 7 | 2 / 4 | 2 / 4 |
| [Perplexity 1.5.0](services/perplexity.md) | 4 | 3 | 1 | 4 | 7 / 5 | 7 / 7 |
| **All 48 pairs** | **12** | **12** | **5** | **19** | **24 / 17** | **25 / 22** |

Tavily’s MCP path completed two more jobs at lower measured cost. Both net gains came from Node.js. The Perplexity comparison reached parity after two MCP agents finished with one more turn. Firecrawl’s largest remaining gap involved a survey task that its MCP agent later passed in the clean check. Exa’s API won the survey task three times even though the MCP agent received the target text.

These are paired observations on one host with GPT-5.4 mini (2026-03-17). The service can return different material to different requests. Agents also choose different actions. A paired outcome alone cannot identify a package defect. Across 32 combinations of provider, path and task, **14 changed pass status across the three repeats**. The four development questions are the units of generalization.

## What had to go right

| Original measure | Direct API | MCP |
|---|---:|---:|
| Required passages obtained with their source URL | 139 / 144 | 140 / 144 |
| Present in the server text | — | 140 / 144 |
| Together in a prepared display by the deadline | 125 / 144 | 140 / 144 |
| Present in an input actually sent to the model | 123 / 144 | 128 / 144 |
| Correct values with eligible support submitted | 99 / 144 | 96 / 144 |
| Jobs with all required evidence delivered | 36 / 48 | 39 / 48 |
| Jobs with both submissions | 43 / 48 | 36 / 48 |
| Jobs with correct values and decision | 40 / 48 | 33 / 48 |
| Correct jobs failing a citation requirement | 16 | 16 |
| Jobs with all claims supported and a wrong decision | 0 | 2 |
| **Fully usable jobs** | **24 / 48** | **17 / 48** |

The first five rows count required field instances. The rest count jobs. A single passage can support multiple fields. Some long replies were clipped initially and inspected again in JavaScript. Prepared evidence counts a qualifying display anywhere before its deadline. A model input must actually carry that display to count as received.

Each path produced **16 jobs with the right values and conclusion that still failed the evidence contract**. A wrong page, a reconstructed quote or a missing URL can leave the recipient with verification work. The benchmark can identify that exposure. It has yet to measure how long a person would spend checking it. An alternate citation can be informative and still violate a specific request.

## How we isolated the runner’s effect

The runner admitted model requests using serialized UTF-8 bytes plus a framing allowance. It compared this conservative estimate with the remaining 64,000 cumulative input tokens. The rule applied to both interfaces. The size and shape of their replies differed.

1. We rebuilt the exact next input from every stopped primary trace. The provider’s [input count endpoint](https://developers.openai.com/api/docs/guides/token-counting) reproduced all eight known control counts exactly. All 17 denied requests fit, with 13,925 to 36,943 tokens to spare. See [the measurement for each request](services-admission.csv).
2. We froze the original grades before submitting those 17 requests once. No new tool calls were executed. Every response reported the measured input count. The original opening, when submitted, remained fixed. The same source, decision and active-time limits applied. See [the separate results](services-continuation.csv) and [receipts](../evidence/services-continuation.json).
3. Of five API stops, one passed, one answered unsuccessfully and three requested a tool. Of twelve MCP stops, five passed, six answered unsuccessfully and one requested a tool. The four tool requests remain unfinished. A prospective policy that allowed further calls could produce different results.

The initial rule gave the two paths unequal exposure to early termination. The one-turn check measures how often a job could finish immediately using already acquired evidence. Treating every stop as a recoverable pass would have credited eleven jobs that did not pass this test.

## Why the workload changes the conclusion

| Task, 12 pairs each | Original API | Original MCP | One extra turn API | One extra turn MCP |
|---|---:|---:|---:|---:|
| Node.js release status and native domain restriction | 7 | 6 | 7 | 10 |
| Python regression and days to its fix | 3 | 4 | 3 | 5 |
| SQLite releases eligible by a cutoff | 8 | 6 | 9 | 6 |
| Survey with an explicitly uncollected month | 6 | 1 | 6 | 1 |

Under the one-turn check, the three software tasks together favored MCP by two jobs, 21 to 19. The survey task favored the API by five, 6 to 1. **Giving one question a quarter of the weight changes the sign of the result.** Open the [standalone report](services-mix.html) locally, choose *One extra turn* and compare *Software only* with *Equal*. The four services have equal weight throughout. The chart reports percentage points of supported completion and the estimated cost per attempt separately.

This sensitivity is a reason to specify the workload before choosing a headline score. Equal weighting here describes the experimental design. It makes no claim about the research mix a user values or the relative cost of an omission, a false inclusion and an unverified answer.

## Three tests that localize a failure

- **Did the filter reach the service?** All 24 Node.js attempts made a successful restricted search before the opening response. All 51 upstream searches specified only nodejs.org. No returned web hit was outside that domain. Only 13 jobs passed the full task.
- **Did the package remove text?** A [same-response check](services-fidelity.csv) inspected 220 occurrences of requested targets and 528 additional beginning, middle and end windows in eligible results, including repeats. Each window contained 12 normalized words. All 748 appeared with their source URL in the text replies. Initial displays retained 694. Structured content was present for 327 checks and retained all 327. Occurrences can repeat, and co-presence in a multi-result reply cannot guarantee correct attribution. These checks cannot rule out loss of other metadata, content outside the sampled sections or capabilities a tool never requested.
- **Did the host conceal the source?** In [72 matching direct API displays](services-url-order.csv), we moved existing location fields to the front without changing values or length. Ten displays gained 13 visible target occurrences. None lost any. All changes were in Perplexity responses. No Firecrawl API display met the exact full-response prefix criterion. We did not regrade a single answer on the hypothetical output.

## What the runs cost

| Equal task mix | API cost | MCP cost | API cost per pass | MCP cost per pass |
|---|---:|---:|---:|---:|
| Original 96 attempts | $1.4320 | $1.2432 | $0.0597 | $0.0731 |
| Including the extra inference on each stop | $1.4517 | $1.3099 | $0.0581 | $0.0595 |

Each cost per pass includes every unsuccessful attempt. This second row adds only the actual continuation inferences. Both rows exclude the separate count audit. Observed costs depend on cache hits, credit assumptions and early exits. The development ledger also carries reserves for requests whose final billing was unavailable.

| Component | USD at study rates |
|---|---:|
| Eight preflight operations | 0.045000 |
| Eight excluded pilot assignments | 0.283652 |
| Four assignments in pairs affected by our early Firecrawl policy | 0.121958 |
| 96 primary assignments | 2.675236 |
| Interrupted OpenAI call before resuming the first audit batch | 0.025673 |
| 16 separate clean-check assignments | 0.356877 |
| 17 additional model calls | 0.086417 |
| Extra allowance for 25 token counts | 0.825024 |
| **New ledger total including all reserves** | **4.419836** |

Components are rounded independently. The total consists of $3.515140 settled at the study rates and $0.904697 held. The latter includes the count allowance at the full byte forecast valued as ordinary input. The count endpoint provided no billing receipt, so the ledger holds that amount as a precaution. The cumulative development total is $11.440337 including earlier work, below $25. No invoice reconciliation, human verification time or downstream error cost is included.

## Replication and next decision

The separate check used a fresh GitHub checkout, the lockfile, Node 24.15.0 and a different seed. The runner shared the same budget ledger. On Node.js and the survey, the API passed four of eight jobs and MCP passed three. Two pairs passed on both paths, two on the API alone, one on MCP alone and three on neither. The check tests reproducibility of execution on the same accounts and questions. It is excluded from the main score. [Verify the record offline or repeat the small check](../docs/services-reproduction.md).

The earlier Exa reference study also counted some prepared results as received. [The corrected accounting](passages.md) puts all-evidence receipt at 132 of 144 assignments. The 142 figure describes preparation. The 71 passes stand.

**Next experiment.** Use measured admission on a forecast rejection and preserve the original prefix as a comparison. Run fresh questions with explicit unknowns and matched ordinary lookups. Keep the four published servers and native interfaces fixed. Track the cost of the count itself, later tool requests, supported answers and false inclusions. Decide what population of tasks to represent before turning this into a release score.
