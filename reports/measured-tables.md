# Measured admission by service and workload

Each pair uses the same provider, task and model snapshot. A pass requires two timely, supported submissions, the correct decision and the requested procedure. All counts include valid failures. The separate pilot never contributes to the primary comparison.

## Fresh questions

| Provider | Pairs | Both | API only | MCP only | Neither | API passes | MCP passes | MCP minus API (pp) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | 16 | 6 | 3 | 3 | 4 | 9 | 9 | 0.0 |
| firecrawl | 16 | 4 | 2 | 5 | 5 | 6 | 9 | 18.8 |
| perplexity | 16 | 6 | 5 | 0 | 5 | 11 | 6 | -31.3 |
| tavily | 16 | 3 | 3 | 4 | 6 | 6 | 7 | 6.3 |

### Apply the four rule combinations to the same histories

The old gate would have stopped at the first threatened request. Count only keeps the old citation rule. Literal only keeps the old gate. Both is the actual live outcome. A job can need both corrections.

| Provider | Path | Jobs | Old rules | Count only | Literal only | Both | Extra supported claims on live answers | Tasks with differing repeat results |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 16 | 9 | 9 | 9 | 9 | 0 | 3/8 |
| exa | mcp | 16 | 8 | 9 | 8 | 9 | 0 | 3/8 |
| firecrawl | api | 16 | 6 | 6 | 6 | 6 | 6 | 2/8 |
| firecrawl | mcp | 16 | 7 | 9 | 7 | 9 | 2 | 1/8 |
| perplexity | api | 16 | 10 | 11 | 10 | 11 | 0 | 3/8 |
| perplexity | mcp | 16 | 4 | 6 | 4 | 6 | 0 | 2/8 |
| tavily | api | 16 | 4 | 5 | 5 | 6 | 4 | 4/8 |
| tavily | mcp | 16 | 7 | 7 | 7 | 7 | 0 | 3/8 |

### Where support was lost

A field must appear in one eligible source. Prepared refers to a host display. Received requires that a later model request actually included it. Supported requires the submitted value and citation to pass. Each job has three required fields.

| Provider | Path | Required | Returned | In server text | Prepared | Received | Supported | All fields supported but wrong decision |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 48 | 47 | — | 47 | 47 | 42 | 2 |
| exa | mcp | 48 | 47 | 47 | 47 | 47 | 40 | 2 |
| firecrawl | api | 48 | 48 | — | 42 | 42 | 40 | 1 |
| firecrawl | mcp | 48 | 48 | 48 | 48 | 44 | 39 | 1 |
| perplexity | api | 48 | 48 | — | 42 | 42 | 39 | 1 |
| perplexity | mcp | 48 | 48 | 48 | 48 | 48 | 38 | 2 |
| tavily | api | 48 | 47 | — | 44 | 44 | 38 | 0 |
| tavily | mcp | 48 | 40 | 40 | 39 | 39 | 34 | 0 |

### Decision and format diagnostics

Keys only counts failures due solely to extra or missing top-level keys. Derivation replaces an existing decision string using the submitted values and a task-specific formula. It does not supply missing facts, relax the schema, repair citations or change the live scores. Gains and losses include all changes to strict completion under this diagnostic.

| Provider | Path | Three supported fields | Keys only | Decision recomputed, passes gained | Passes lost |
|---|---|---:|---:|---:|---:|
| exa | api | 11 | 0 | 2 | 0 |
| exa | mcp | 11 | 0 | 1 | 0 |
| firecrawl | api | 10 | 3 | 1 | 0 |
| firecrawl | mcp | 11 | 1 | 1 | 0 |
| perplexity | api | 12 | 0 | 1 | 0 |
| perplexity | mcp | 9 | 1 | 2 | 0 |
| tavily | api | 8 | 2 | 0 | 0 |
| tavily | mcp | 7 | 0 | 0 | 0 |

### Admission and resources

Threatened jobs would have stopped under the old host. Counts and executed requests are per turn. Input stops are jobs that ran out of measured input. Workload covers the agent and underlying requests, including unpriced service reservations. Count holds are separate conservative allowances. Neither column includes interruption overhead.

| Provider | Path | Threatened jobs | Counts | Executed | Input stops | Input tokens | Upstream requests | Workload | Count holds |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 0 | 0 | 0 | 0 | 321130 | 44 | $0.3795 | $0.0000 |
| exa | mcp | 2 | 2 | 2 | 0 | 327793 | 48 | $0.4001 | $0.0754 |
| firecrawl | api | 0 | 0 | 0 | 0 | 320578 | 58 | $0.5308 | $0.0000 |
| firecrawl | mcp | 7 | 16 | 14 | 2 | 544183 | 50 | $0.4732 | $0.6464 |
| perplexity | api | 2 | 2 | 2 | 0 | 396243 | 54 | $0.3301 | $0.0685 |
| perplexity | mcp | 6 | 6 | 6 | 0 | 471167 | 49 | $0.2784 | $0.2029 |
| tavily | api | 2 | 2 | 2 | 0 | 400228 | 46 | $0.5610 | $0.0656 |
| tavily | mcp | 0 | 0 | 0 | 0 | 321333 | 55 | $0.6153 | $0.0000 |

### Work after the earlier stopping point

This counts all subsequent generations and their upstream requests on the same histories. It excludes earlier calls, count allowances and interruptions. A gained pass here keeps literal copying enabled in both comparisons.

| Provider | Path | Jobs continued | Further generations | Further requests | Further workload | Passes gained |
|---|---|---:|---:|---:|---:|---:|
| exa | api | 0 | 0 | 0 | $0.0000 | 0 |
| exa | mcp | 2 | 2 | 0 | $0.0094 | 1 |
| firecrawl | api | 0 | 0 | 0 | $0.0000 | 0 |
| firecrawl | mcp | 7 | 14 | 8 | $0.1048 | 2 |
| perplexity | api | 2 | 2 | 0 | $0.0086 | 1 |
| perplexity | mcp | 6 | 6 | 0 | $0.0268 | 2 |
| tavily | api | 2 | 2 | 0 | $0.0080 | 1 |
| tavily | mcp | 0 | 0 | 0 | $0.0000 | 0 |

### Interruptions

The comparison above retains every scheduled pair. Here we omit both paths whenever either path needed a resume, including a restored first turn. These counts are a sensitivity check.

| Provider | Pairs omitted | Pairs left | API passes | MCP passes |
|---|---:|---:|---:|---:|
| firecrawl | 1 | 15 | 6 | 8 |

### Task results

| Provider | Task | Pairs | API passes | MCP passes | API input stops | MCP input stops |
|---|---|---:|---:|---:|---:|---:|
| exa | employment | 2 | 0 | 0 | 0 | 0 |
| exa | node22 | 2 | 2 | 2 | 0 | 0 |
| exa | node24 | 2 | 1 | 1 | 0 | 0 |
| exa | prices | 2 | 2 | 0 | 0 | 0 |
| exa | python312 | 2 | 0 | 2 | 0 | 0 |
| exa | python39 | 2 | 1 | 1 | 0 | 0 |
| exa | sqlite43 | 2 | 2 | 2 | 0 | 0 |
| exa | sqlite49 | 2 | 1 | 1 | 0 | 0 |
| firecrawl | employment | 2 | 0 | 0 | 0 | 0 |
| firecrawl | node22 | 2 | 2 | 0 | 0 | 1 |
| firecrawl | node24 | 2 | 0 | 0 | 0 | 1 |
| firecrawl | prices | 2 | 1 | 2 | 0 | 0 |
| firecrawl | python312 | 2 | 0 | 2 | 0 | 0 |
| firecrawl | python39 | 2 | 0 | 1 | 0 | 0 |
| firecrawl | sqlite43 | 2 | 2 | 2 | 0 | 0 |
| firecrawl | sqlite49 | 2 | 1 | 2 | 0 | 0 |
| perplexity | employment | 2 | 1 | 0 | 0 | 0 |
| perplexity | node22 | 2 | 2 | 2 | 0 | 0 |
| perplexity | node24 | 2 | 1 | 0 | 0 | 0 |
| perplexity | prices | 2 | 0 | 0 | 0 | 0 |
| perplexity | python312 | 2 | 2 | 1 | 0 | 0 |
| perplexity | python39 | 2 | 1 | 0 | 0 | 0 |
| perplexity | sqlite43 | 2 | 2 | 1 | 0 | 0 |
| perplexity | sqlite49 | 2 | 2 | 2 | 0 | 0 |
| tavily | employment | 2 | 0 | 0 | 0 | 0 |
| tavily | node22 | 2 | 1 | 2 | 0 | 0 |
| tavily | node24 | 2 | 1 | 1 | 0 | 0 |
| tavily | prices | 2 | 1 | 1 | 0 | 0 |
| tavily | python312 | 2 | 0 | 0 | 0 | 0 |
| tavily | python39 | 2 | 1 | 2 | 0 | 0 |
| tavily | sqlite43 | 2 | 0 | 0 | 0 | 0 |
| tavily | sqlite49 | 2 | 2 | 1 | 0 | 0 |

### Leave one family out

Each row omits all attempts from one authority. The differences describe sensitivity to task choice.

| Provider | Omitted family | Pairs left | API passes | MCP passes | MCP minus API (pp) |
|---|---|---:|---:|---:|---:|
| exa | bls.gov | 12 | 7 | 9 | 16.7 |
| exa | nodejs.org | 12 | 6 | 6 | 0.0 |
| exa | python.org | 12 | 8 | 6 | -16.7 |
| exa | sqlite.org | 12 | 6 | 6 | 0.0 |
| firecrawl | bls.gov | 12 | 5 | 7 | 16.7 |
| firecrawl | nodejs.org | 12 | 4 | 9 | 41.7 |
| firecrawl | python.org | 12 | 6 | 6 | 0.0 |
| firecrawl | sqlite.org | 12 | 3 | 5 | 16.7 |
| perplexity | bls.gov | 12 | 10 | 6 | -33.3 |
| perplexity | nodejs.org | 12 | 8 | 4 | -33.3 |
| perplexity | python.org | 12 | 8 | 5 | -25.0 |
| perplexity | sqlite.org | 12 | 7 | 3 | -33.3 |
| tavily | bls.gov | 12 | 5 | 6 | 8.3 |
| tavily | nodejs.org | 12 | 4 | 4 | 0.0 |
| tavily | python.org | 12 | 5 | 5 | 0.0 |
| tavily | sqlite.org | 12 | 4 | 6 | 16.7 |

## Original Firecrawl questions

| Provider | Pairs | Both | API only | MCP only | Neither | API passes | MCP passes | MCP minus API (pp) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | 12 | 3 | 3 | 2 | 4 | 6 | 5 | -8.3 |

### Apply the four rule combinations to the same histories

The old gate would have stopped at the first threatened request. Count only keeps the old citation rule. Literal only keeps the old gate. Both is the actual live outcome. A job can need both corrections.

| Provider | Path | Jobs | Old rules | Count only | Literal only | Both | Extra supported claims on live answers | Tasks with differing repeat results |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | api | 12 | 5 | 5 | 6 | 6 | 9 | 2/4 |
| firecrawl | mcp | 12 | 3 | 5 | 3 | 5 | 5 | 2/4 |

### Where support was lost

A field must appear in one eligible source. Prepared refers to a host display. Received requires that a later model request actually included it. Supported requires the submitted value and citation to pass. Each job has three required fields.

| Provider | Path | Required | Returned | In server text | Prepared | Received | Supported | All fields supported but wrong decision |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | api | 36 | 36 | — | 30 | 30 | 30 | 1 |
| firecrawl | mcp | 36 | 36 | 36 | 35 | 35 | 26 | 0 |

### Decision and format diagnostics

Keys only counts failures due solely to extra or missing top-level keys. Derivation replaces an existing decision string using the submitted values and a task-specific formula. It does not supply missing facts, relax the schema, repair citations or change the live scores. Gains and losses include all changes to strict completion under this diagnostic.

| Provider | Path | Three supported fields | Keys only | Decision recomputed, passes gained | Passes lost |
|---|---|---:|---:|---:|---:|
| firecrawl | api | 9 | 2 | 1 | 0 |
| firecrawl | mcp | 6 | 1 | 0 | 0 |

### Admission and resources

Threatened jobs would have stopped under the old host. Counts and executed requests are per turn. Input stops are jobs that ran out of measured input. Workload covers the agent and underlying requests, including unpriced service reservations. Count holds are separate conservative allowances. Neither column includes interruption overhead.

| Provider | Path | Threatened jobs | Counts | Executed | Input stops | Input tokens | Upstream requests | Workload | Count holds |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | api | 1 | 1 | 1 | 0 | 298823 | 44 | $0.4312 | $0.0322 |
| firecrawl | mcp | 7 | 9 | 8 | 1 | 419039 | 37 | $0.3467 | $0.3834 |

### Work after the earlier stopping point

This counts all subsequent generations and their upstream requests on the same histories. It excludes earlier calls, count allowances and interruptions. A gained pass here keeps literal copying enabled in both comparisons.

| Provider | Path | Jobs continued | Further generations | Further requests | Further workload | Passes gained |
|---|---|---:|---:|---:|---:|---:|
| firecrawl | api | 1 | 1 | 0 | $0.0039 | 0 |
| firecrawl | mcp | 7 | 8 | 2 | $0.0523 | 2 |

### Interruptions

The comparison above retains every scheduled pair. Here we omit both paths whenever either path needed a resume, including a restored first turn. These counts are a sensitivity check.

| Provider | Pairs omitted | Pairs left | API passes | MCP passes |
|---|---:|---:|---:|---:|
| firecrawl | 2 | 10 | 4 | 3 |

### Task results

| Provider | Task | Pairs | API passes | MCP passes | API input stops | MCP input stops |
|---|---|---:|---:|---:|---:|---:|
| firecrawl | gap | 3 | 3 | 1 | 0 | 0 |
| firecrawl | registry | 3 | 2 | 3 | 0 | 0 |
| firecrawl | repair | 3 | 0 | 1 | 0 | 0 |
| firecrawl | runtime | 3 | 1 | 0 | 0 | 1 |

### Leave one family out

Each row omits all attempts from one authority. The differences describe sensitivity to task choice.

| Provider | Omitted family | Pairs left | API passes | MCP passes | MCP minus API (pp) |
|---|---|---:|---:|---:|---:|
| firecrawl | bls.gov | 9 | 3 | 4 | 11.1 |
| firecrawl | nodejs.org | 9 | 5 | 5 | 0.0 |
| firecrawl | python.org | 9 | 6 | 4 | -22.2 |
| firecrawl | sqlite.org | 9 | 4 | 2 | -22.2 |

## Excluded pilot

| Provider | Pairs | Both | API only | MCP only | Neither | API passes | MCP passes | MCP minus API (pp) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | 2 | 0 | 0 | 1 | 1 | 0 | 1 | 50.0 |

### Apply the four rule combinations to the same histories

The old gate would have stopped at the first threatened request. Count only keeps the old citation rule. Literal only keeps the old gate. Both is the actual live outcome. A job can need both corrections.

| Provider | Path | Jobs | Old rules | Count only | Literal only | Both | Extra supported claims on live answers | Tasks with differing repeat results |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | api | 2 | 0 | 0 | 0 | 0 | 3 | — |
| firecrawl | mcp | 2 | 1 | 1 | 1 | 1 | 0 | — |

### Where support was lost

A field must appear in one eligible source. Prepared refers to a host display. Received requires that a later model request actually included it. Supported requires the submitted value and citation to pass. Each job has three required fields.

| Provider | Path | Required | Returned | In server text | Prepared | Received | Supported | All fields supported but wrong decision |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | api | 6 | 6 | — | 6 | 6 | 5 | 0 |
| firecrawl | mcp | 6 | 6 | 6 | 6 | 6 | 5 | 0 |

### Decision and format diagnostics

Keys only counts failures due solely to extra or missing top-level keys. Derivation replaces an existing decision string using the submitted values and a task-specific formula. It does not supply missing facts, relax the schema, repair citations or change the live scores. Gains and losses include all changes to strict completion under this diagnostic.

| Provider | Path | Three supported fields | Keys only | Decision recomputed, passes gained | Passes lost |
|---|---|---:|---:|---:|---:|
| firecrawl | api | 1 | 1 | 0 | 0 |
| firecrawl | mcp | 1 | 0 | 0 | 0 |

### Admission and resources

Threatened jobs would have stopped under the old host. Counts and executed requests are per turn. Input stops are jobs that ran out of measured input. Workload covers the agent and underlying requests, including unpriced service reservations. Count holds are separate conservative allowances. Neither column includes interruption overhead.

| Provider | Path | Threatened jobs | Counts | Executed | Input stops | Input tokens | Upstream requests | Workload | Count holds |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | api | 0 | 0 | 0 | 0 | 52090 | 7 | $0.0662 | $0.0000 |
| firecrawl | mcp | 0 | 0 | 0 | 0 | 53242 | 4 | $0.0503 | $0.0000 |

### Work after the earlier stopping point

This counts all subsequent generations and their upstream requests on the same histories. It excludes earlier calls, count allowances and interruptions. A gained pass here keeps literal copying enabled in both comparisons.

| Provider | Path | Jobs continued | Further generations | Further requests | Further workload | Passes gained |
|---|---|---:|---:|---:|---:|---:|
| firecrawl | api | 0 | 0 | 0 | $0.0000 | 0 |
| firecrawl | mcp | 0 | 0 | 0 | $0.0000 | 0 |

### Task results

| Provider | Task | Pairs | API passes | MCP passes | API input stops | MCP input stops |
|---|---|---:|---:|---:|---:|---:|
| firecrawl | gap | 1 | 0 | 0 | 0 | 0 |
| firecrawl | runtime | 1 | 0 | 1 | 0 | 0 |
