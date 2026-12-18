# Web search through MCP · Terra pilot

[Open the offline report](index.html) · [Download the rows](runs.csv) · [Reproduce](../../docs/terra.md) · [Schedule](../../docs/terra-plan.md)

What changes when the same agent uses a pinned MCP server instead of a direct client for that service? Across 32 matched jobs, the API passed **27/32** and MCP passed **27/32**. The observed difference was **0.0 percentage points** (MCP minus API). A second grading rule gives 32/32 and 32/32 respectively. A few repeated tasks cannot establish a general advantage.

## What the agent delivered

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Core | 8 | 6 | 1 | 1 | 0 | 7/8 | 7/8 | 8/8 | 8/8 | $0.6005 |
| Extension | 8 | 6 | 0 | 0 | 2 | 6/8 | 6/8 | 8/8 | 8/8 | $0.8647 |
| Reversed order | 16 | 14 | 0 | 0 | 2 | 14/16 | 14/16 | 16/16 | 16/16 | $1.6265 |
| All live | 32 | 26 | 1 | 1 | 4 | 27/32 | 27/32 | 32/32 | 32/32 | $3.0917 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

The core covers SQLite release dates and a domain-restricted Node.js search. The extension adds a Python installer decision and an explicit gap in a BLS time series. Reversed assignments reuse the same tasks with fresh sessions. Trials sharing sources and prompts are correlated.

## Each service against its own API

| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [Exa](exa.md) | 8 | 6 | 0 | 0 | 2 | 6/8 | 6/8 | 8/8 | 8/8 | $0.6885 |
| [Firecrawl](firecrawl.md) | 8 | 6 | 0 | 1 | 1 | 6/8 | 7/8 | 8/8 | 8/8 | $1.2641 |
| [Tavily](tavily.md) | 8 | 7 | 1 | 0 | 0 | 8/8 | 7/8 | 8/8 | 8/8 | $0.7670 |
| [Perplexity](perplexity.md) | 8 | 7 | 0 | 0 | 1 | 7/8 | 7/8 | 8/8 | 8/8 | $0.3722 |

¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.

A pass needs both valid submissions, all three correct values with timely citations, a correct decision and any required search policy. 64 of 64 attempts returned the right values and decision before checking citations and policy. The difference between the two scoring rules is observable on the same recorded answers.

## Did the evidence survive?

Hold the service responses to the MCP calls fixed. Across 93 successful calls, those responses contained 96 of 96 required facts by the submission deadline. Rendering these exact responses through the direct host exposed 96 facts. The MCP path exposed 96. This separate check uses the expanded evidence rule. It measures evidence availability for those requests, independent of which citation the agent chose.

## Resources

The live pilot cost $3.0917 at the stated rates, including 87 service requests with estimated charges. The first eight live pairs cost $0.6005. Frozen controls cost another $0.0151 and are excluded from every live table. No account invoice was checked.

The runner allowed 180 service requests and blocked 0. It delivered 36 tool messages larger than the former 12 KiB threshold. The largest input to any one generation was 121,699 tokens. An input total summed across turns is not a context-window measurement.

## What can be concluded?

The first round revealed alternate evidence forms. We froze the expanded checks before reversing order. See the [review log](../../docs/terra-review.md) for the exact changes and the intermediate scores.

The paired outcomes describe these clients, model settings, tasks and observed service replies. A difference can arise from tool choice, varying retrieval, formatting, citation selection or checking. Only the same-response check holds the retrieved data fixed. Use the individual case records to investigate disagreements before attributing a failure to an MCP server.

Historical GPT-5.4 mini experiments used different host and grading rules. Their results remain archived for development and are excluded here.
