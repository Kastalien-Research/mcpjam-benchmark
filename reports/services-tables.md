# Four search services, paired results

The API and MCP columns compare independent attempts with the same provider. Costs include failed attempts and unresolved request reservations at the study rates. Each task contributes a pair per round. Repeats of one task are correlated.

## Main comparison

| Service | Pairs | Both | API only | MCP only | Neither | API passes | MCP passes | API cost | MCP cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | 12 | 6 | 3 | 1 | 2 | 9 | 7 | $0.2604 | $0.3076 |
| firecrawl | 12 | 1 | 5 | 0 | 6 | 6 | 1 | $0.3993 | $0.2846 |
| tavily | 12 | 1 | 1 | 3 | 7 | 2 | 4 | $0.5404 | $0.4279 |
| perplexity | 12 | 4 | 3 | 1 | 4 | 7 | 5 | $0.2319 | $0.2230 |

### Passage availability and supported claims

The unit here is a required field by its submission deadline. Service counts include only a matching official URL and target text in a single returned document. The server column checks the text reply before clipping. Prepared counts reflect the host display. Model counts require that a subsequent model call actually received that display. A final tool result may have been ready when the next call exceeded the budget. The submitted claim still needs to identify its own support.

| Service | Path | Required | Service | Server | Prepared | Model | Supported | Correct value without support |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 36 | 36 | — | 36 | 34 | 31 | 2 |
| exa | mcp | 36 | 36 | 36 | 36 | 34 | 30 | 4 |
| firecrawl | api | 36 | 35 | — | 31 | 31 | 23 | 11 |
| firecrawl | mcp | 36 | 35 | 35 | 35 | 26 | 18 | 7 |
| tavily | api | 36 | 32 | — | 31 | 31 | 20 | 9 |
| tavily | mcp | 36 | 33 | 33 | 33 | 32 | 24 | 8 |
| perplexity | api | 36 | 36 | — | 27 | 27 | 25 | 11 |
| perplexity | mcp | 36 | 36 | 36 | 36 | 36 | 24 | 3 |

### Research outcomes

Correct requires all values and the derived decision. Evidence gaps count correct answers with at least one missing or ineligible citation under the requested rules. Decision errors have all three claims supported and a wrong or missing conclusion. The last column counts jobs that passed every requirement including structure and search restrictions.

| Service | Path | Jobs | Both submissions | Correct | Evidence gaps among correct | All claims supported | Decision errors with support | Strict passes |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 12 | 11 | 10 | 1 | 9 | 0 | 9 |
| exa | mcp | 12 | 11 | 11 | 4 | 7 | 0 | 7 |
| firecrawl | api | 12 | 11 | 11 | 5 | 6 | 0 | 6 |
| firecrawl | mcp | 12 | 7 | 5 | 4 | 3 | 2 | 1 |
| tavily | api | 12 | 9 | 7 | 5 | 2 | 0 | 2 |
| tavily | mcp | 12 | 10 | 9 | 5 | 4 | 0 | 4 |
| perplexity | api | 12 | 12 | 12 | 5 | 7 | 0 | 7 |
| perplexity | mcp | 12 | 8 | 8 | 3 | 5 | 0 | 5 |

### Full workload by path

Input stops reflect the runner's conservative admission rule. Time sums agent loops, excluding startup. Repeat splits count disagreeing pairs of repeats of the same task. A credit belongs to its own provider. Dollar amounts are reference estimates.

| Service | Path | Jobs | Searches | Reads | Input | Cached | Output | Input stops | Clipped actions | Seconds | Credits | Model | Retrieval | Repeat splits |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 12 | 23 | 7 | 166772 | 75776 | 3876 | 1 | 10 | 59.6 | — | $0.0914 | $0.1690 | 4/12 |
| exa | mcp | 12 | 27 | 13 | 248336 | 154496 | 4811 | 1 | 13 | 87.5 | — | $0.1036 | $0.2040 | 4/12 |
| firecrawl | api | 12 | 21 | 24 | 246236 | 162304 | 5378 | 1 | 11 | 170.2 | 60 | $0.0993 | $0.3000 | 4/12 |
| firecrawl | mcp | 12 | 7 | 27 | 287408 | 210304 | 3564 | 5 | 14 | 116.9 | 39 | $0.0896 | $0.1950 | 2/12 |
| tavily | api | 12 | 29 | 17 | 293270 | 154496 | 5507 | 3 | 22 | 161.4 | 47 | $0.1404 | $0.4000 | 4/12 |
| tavily | mcp | 12 | 23 | 18 | 228837 | 137728 | 4724 | 2 | 8 | 85.7 | 41 | $0.0999 | $0.3280 | 4/12 |
| perplexity | api | 12 | 20 | 18 | 261936 | 158976 | 5054 | 0 | 10 | 81.1 | — | $0.1119 | $0.1200 | 2/12 |
| perplexity | mcp | 12 | 21 | 18 | 299149 | 193664 | 3865 | 4 | 11 | 140.1 | — | $0.1110 | $0.1120 | 4/12 |

### Tasks and rounds

Each cell gives strict passes over attempts. Filter success requires a successful domain-restricted opening search and the requested restriction on every upstream search in that job.

| Service | Task | API | MCP | API filter | MCP filter | Both | API only | MCP only | Neither |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | gap | 3/3 | 0/3 | — | — | 0 | 3 | 0 | 0 |
| exa | registry | 2/3 | 2/3 | — | — | 2 | 0 | 0 | 1 |
| exa | repair | 1/3 | 2/3 | — | — | 1 | 0 | 1 | 1 |
| exa | runtime | 3/3 | 3/3 | 3/3 | 3/3 | 3 | 0 | 0 | 0 |
| firecrawl | gap | 3/3 | 0/3 | — | — | 0 | 3 | 0 | 0 |
| firecrawl | registry | 2/3 | 1/3 | — | — | 1 | 1 | 0 | 1 |
| firecrawl | repair | 0/3 | 0/3 | — | — | 0 | 0 | 0 | 3 |
| firecrawl | runtime | 1/3 | 0/3 | 3/3 | 3/3 | 0 | 1 | 0 | 2 |
| tavily | gap | 0/3 | 0/3 | — | — | 0 | 0 | 0 | 3 |
| tavily | registry | 1/3 | 0/3 | — | — | 0 | 1 | 0 | 2 |
| tavily | repair | 1/3 | 2/3 | — | — | 1 | 0 | 1 | 1 |
| tavily | runtime | 0/3 | 2/3 | 3/3 | 3/3 | 0 | 0 | 2 | 1 |
| perplexity | gap | 0/3 | 1/3 | — | — | 0 | 0 | 1 | 2 |
| perplexity | registry | 3/3 | 3/3 | — | — | 3 | 0 | 0 | 0 |
| perplexity | repair | 1/3 | 0/3 | — | — | 0 | 1 | 0 | 2 |
| perplexity | runtime | 3/3 | 1/3 | 3/3 | 3/3 | 1 | 2 | 0 | 0 |

## Development pilot

| Service | Pairs | Both | API only | MCP only | Neither | API passes | MCP passes | API cost | MCP cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | 1 | 0 | 1 | 0 | 0 | 1 | 0 | $0.0240 | $0.0119 |
| firecrawl | 1 | 0 | 0 | 0 | 1 | 0 | 0 | $0.0696 | $0.0276 |
| tavily | 1 | 0 | 0 | 1 | 0 | 0 | 1 | $0.0523 | $0.0497 |
| perplexity | 1 | 0 | 0 | 0 | 1 | 0 | 0 | $0.0233 | $0.0252 |

### Passage availability and supported claims

The unit here is a required field by its submission deadline. Service counts include only a matching official URL and target text in a single returned document. The server column checks the text reply before clipping. Prepared counts reflect the host display. Model counts require that a subsequent model call actually received that display. A final tool result may have been ready when the next call exceeded the budget. The submitted claim still needs to identify its own support.

| Service | Path | Required | Service | Server | Prepared | Model | Supported | Correct value without support |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 4 | 4 | — | 4 | 4 | 4 | 0 |
| exa | mcp | 4 | 4 | 4 | 4 | 4 | 2 | 2 |
| firecrawl | api | 4 | 2 | — | 0 | 0 | 0 | 4 |
| firecrawl | mcp | 4 | 2 | 2 | 2 | 2 | 2 | 0 |
| tavily | api | 4 | 4 | — | 4 | 4 | 2 | 0 |
| tavily | mcp | 4 | 4 | 4 | 4 | 4 | 4 | 0 |
| perplexity | api | 4 | 4 | — | 4 | 4 | 2 | 2 |
| perplexity | mcp | 4 | 4 | 4 | 4 | 4 | 2 | 0 |

### Research outcomes

Correct requires all values and the derived decision. Evidence gaps count correct answers with at least one missing or ineligible citation under the requested rules. Decision errors have all three claims supported and a wrong or missing conclusion. The last column counts jobs that passed every requirement including structure and search restrictions.

| Service | Path | Jobs | Both submissions | Correct | Evidence gaps among correct | All claims supported | Decision errors with support | Strict passes |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 1 | 1 | 1 | 0 | 1 | 0 | 1 |
| exa | mcp | 1 | 1 | 1 | 1 | 0 | 0 | 0 |
| firecrawl | api | 1 | 1 | 1 | 1 | 0 | 0 | 0 |
| firecrawl | mcp | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| tavily | api | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| tavily | mcp | 1 | 1 | 1 | 0 | 1 | 0 | 1 |
| perplexity | api | 1 | 1 | 1 | 1 | 0 | 0 | 0 |
| perplexity | mcp | 1 | 0 | 0 | 0 | 0 | 0 | 0 |

### Full workload by path

Input stops reflect the runner's conservative admission rule. Time sums agent loops, excluding startup. Repeat splits count disagreeing pairs of repeats of the same task. A credit belongs to its own provider. Dollar amounts are reference estimates.

| Service | Path | Jobs | Searches | Reads | Input | Cached | Output | Input stops | Clipped actions | Seconds | Credits | Model | Retrieval | Repeat splits |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 1 | 2 | 2 | 17801 | 11264 | 502 | 0 | 0 | 6.2 | — | $0.0080 | $0.0160 | — |
| exa | mcp | 1 | 2 | 4 | 14693 | 9472 | 733 | 0 | 0 | 6.5 | — | $0.0079 | $0.0040 | — |
| firecrawl | api | 1 | 4 | 4 | 20728 | 14080 | 795 | 0 | 0 | 22.6 | 12 | $0.0096 | $0.0600 | — |
| firecrawl | mcp | 1 | 0 | 4 | 16986 | 9600 | 305 | 1 | 0 | 8.0 | 4 | $0.0076 | $0.0200 | — |
| tavily | api | 1 | 5 | 0 | 26929 | 14720 | 445 | 1 | 3 | 9.2 | 3 | $0.0123 | $0.0400 | — |
| tavily | mcp | 1 | 2 | 3 | 24480 | 16384 | 535 | 0 | 0 | 9.5 | 5 | $0.0097 | $0.0400 | — |
| perplexity | api | 1 | 2 | 4 | 16758 | 10112 | 791 | 0 | 0 | 7.0 | — | $0.0093 | $0.0140 | — |
| perplexity | mcp | 1 | 2 | 4 | 26956 | 17152 | 568 | 1 | 0 | 10.0 | — | $0.0112 | $0.0140 | — |

### Tasks and rounds

Each cell gives strict passes over attempts. Filter success requires a successful domain-restricted opening search and the requested restriction on every upstream search in that job.

| Service | Task | API | MCP | API filter | MCP filter | Both | API only | MCP only | Neither |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | twins | 1/1 | 0/1 | — | — | 0 | 1 | 0 | 0 |
| firecrawl | twins | 0/1 | 0/1 | — | — | 0 | 0 | 0 | 1 |
| tavily | twins | 0/1 | 1/1 | — | — | 0 | 0 | 1 | 0 |
| perplexity | twins | 0/1 | 0/1 | — | — | 0 | 0 | 0 | 1 |

## Separate reproduction

| Service | Pairs | Both | API only | MCP only | Neither | API passes | MCP passes | API cost | MCP cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | 2 | 1 | 1 | 0 | 0 | 2 | 1 | $0.0308 | $0.0462 |
| firecrawl | 2 | 1 | 0 | 0 | 1 | 1 | 1 | $0.0563 | $0.0373 |
| tavily | 2 | 0 | 1 | 0 | 1 | 1 | 0 | $0.0661 | $0.0524 |
| perplexity | 2 | 0 | 0 | 1 | 1 | 0 | 1 | $0.0368 | $0.0310 |

### Passage availability and supported claims

The unit here is a required field by its submission deadline. Service counts include only a matching official URL and target text in a single returned document. The server column checks the text reply before clipping. Prepared counts reflect the host display. Model counts require that a subsequent model call actually received that display. A final tool result may have been ready when the next call exceeded the budget. The submitted claim still needs to identify its own support.

| Service | Path | Required | Service | Server | Prepared | Model | Supported | Correct value without support |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 6 | 6 | — | 6 | 6 | 6 | 0 |
| exa | mcp | 6 | 6 | 6 | 6 | 6 | 5 | 1 |
| firecrawl | api | 6 | 6 | — | 6 | 6 | 3 | 3 |
| firecrawl | mcp | 6 | 4 | 4 | 4 | 4 | 4 | 0 |
| tavily | api | 6 | 4 | — | 4 | 4 | 4 | 0 |
| tavily | mcp | 6 | 4 | 4 | 4 | 4 | 3 | 3 |
| perplexity | api | 6 | 6 | — | 3 | 3 | 3 | 3 |
| perplexity | mcp | 6 | 6 | 6 | 6 | 6 | 4 | 0 |

### Research outcomes

Correct requires all values and the derived decision. Evidence gaps count correct answers with at least one missing or ineligible citation under the requested rules. Decision errors have all three claims supported and a wrong or missing conclusion. The last column counts jobs that passed every requirement including structure and search restrictions.

| Service | Path | Jobs | Both submissions | Correct | Evidence gaps among correct | All claims supported | Decision errors with support | Strict passes |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 2 | 2 | 2 | 0 | 2 | 0 | 2 |
| exa | mcp | 2 | 2 | 2 | 1 | 1 | 0 | 1 |
| firecrawl | api | 2 | 2 | 2 | 1 | 1 | 0 | 1 |
| firecrawl | mcp | 2 | 1 | 1 | 0 | 1 | 0 | 1 |
| tavily | api | 2 | 1 | 1 | 0 | 1 | 0 | 1 |
| tavily | mcp | 2 | 2 | 2 | 2 | 0 | 0 | 0 |
| perplexity | api | 2 | 2 | 1 | 1 | 1 | 1 | 0 |
| perplexity | mcp | 2 | 1 | 1 | 0 | 1 | 0 | 1 |

### Full workload by path

Input stops reflect the runner's conservative admission rule. Time sums agent loops, excluding startup. Repeat splits count disagreeing pairs of repeats of the same task. A credit belongs to its own provider. Dollar amounts are reference estimates.

| Service | Path | Jobs | Searches | Reads | Input | Cached | Output | Input stops | Clipped actions | Seconds | Credits | Model | Retrieval | Repeat splits |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | api | 2 | 2 | 2 | 27199 | 12288 | 608 | 0 | 2 | 8.6 | — | $0.0148 | $0.0160 | — |
| exa | mcp | 2 | 4 | 2 | 43655 | 29568 | 759 | 0 | 2 | 17.8 | — | $0.0162 | $0.0300 | — |
| firecrawl | api | 2 | 2 | 4 | 45630 | 32128 | 838 | 0 | 3 | 14.0 | 8 | $0.0163 | $0.0400 | — |
| firecrawl | mcp | 2 | 1 | 3 | 45405 | 35456 | 478 | 1 | 4 | 16.5 | 5 | $0.0123 | $0.0250 | — |
| tavily | api | 2 | 3 | 3 | 38846 | 20480 | 611 | 1 | 5 | 20.6 | 6 | $0.0181 | $0.0480 | — |
| tavily | mcp | 2 | 2 | 3 | 30635 | 20480 | 719 | 0 | 0 | 10.9 | 5 | $0.0124 | $0.0400 | — |
| perplexity | api | 2 | 2 | 4 | 47215 | 23296 | 694 | 0 | 3 | 11.9 | — | $0.0228 | $0.0140 | — |
| perplexity | mcp | 2 | 2 | 4 | 51511 | 35840 | 569 | 1 | 3 | 24.6 | — | $0.0170 | $0.0140 | — |

### Tasks and rounds

Each cell gives strict passes over attempts. Filter success requires a successful domain-restricted opening search and the requested restriction on every upstream search in that job.

| Service | Task | API | MCP | API filter | MCP filter | Both | API only | MCP only | Neither |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| exa | gap | 1/1 | 0/1 | — | — | 0 | 1 | 0 | 0 |
| exa | runtime | 1/1 | 1/1 | 1/1 | 1/1 | 1 | 0 | 0 | 0 |
| firecrawl | gap | 1/1 | 1/1 | — | — | 1 | 0 | 0 | 0 |
| firecrawl | runtime | 0/1 | 0/1 | 1/1 | 1/1 | 0 | 0 | 0 | 1 |
| tavily | gap | 1/1 | 0/1 | — | — | 0 | 1 | 0 | 0 |
| tavily | runtime | 0/1 | 0/1 | 1/1 | 1/1 | 0 | 0 | 0 | 1 |
| perplexity | gap | 0/1 | 1/1 | — | — | 0 | 0 | 1 | 0 |
| perplexity | runtime | 0/1 | 0/1 | 1/1 | 1/1 | 0 | 0 | 0 | 1 |

## Pairs with local admission defects, excluded

| Service | Pairs | Both | API only | MCP only | Neither | API passes | MCP passes | API cost | MCP cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | 2 | 0 | 1 | 0 | 1 | 1 | 0 | $0.0810 | $0.0409 |

### Passage availability and supported claims

The unit here is a required field by its submission deadline. Service counts include only a matching official URL and target text in a single returned document. The server column checks the text reply before clipping. Prepared counts reflect the host display. Model counts require that a subsequent model call actually received that display. A final tool result may have been ready when the next call exceeded the budget. The submitted claim still needs to identify its own support.

| Service | Path | Required | Service | Server | Prepared | Model | Supported | Correct value without support |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | api | 6 | 6 | — | 6 | 6 | 4 | 2 |
| firecrawl | mcp | 6 | 5 | 5 | 5 | 3 | 2 | 1 |

### Research outcomes

Correct requires all values and the derived decision. Evidence gaps count correct answers with at least one missing or ineligible citation under the requested rules. Decision errors have all three claims supported and a wrong or missing conclusion. The last column counts jobs that passed every requirement including structure and search restrictions.

| Service | Path | Jobs | Both submissions | Correct | Evidence gaps among correct | All claims supported | Decision errors with support | Strict passes |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | api | 2 | 2 | 2 | 1 | 1 | 0 | 1 |
| firecrawl | mcp | 2 | 1 | 0 | 0 | 0 | 0 | 0 |

### Full workload by path

Input stops reflect the runner's conservative admission rule. Time sums agent loops, excluding startup. Repeat splits count disagreeing pairs of repeats of the same task. A credit belongs to its own provider. Dollar amounts are reference estimates.

| Service | Path | Jobs | Searches | Reads | Input | Cached | Output | Input stops | Clipped actions | Seconds | Credits | Model | Retrieval | Repeat splits |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | api | 2 | 4 | 4 | 48901 | 29696 | 978 | 0 | 2 | 22.2 | 12 | $0.0210 | $0.0600 | 1/1 |
| firecrawl | mcp | 2 | 1 | 3 | 47326 | 33664 | 701 | 1 | 3 | 34.4 | 5 | $0.0159 | $0.0250 | 0/1 |

### Tasks and rounds

Each cell gives strict passes over attempts. Filter success requires a successful domain-restricted opening search and the requested restriction on every upstream search in that job.

| Service | Task | API | MCP | API filter | MCP filter | Both | API only | MCP only | Neither |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| firecrawl | runtime | 1/2 | 0/2 | 2/2 | 0/2 | 0 | 1 | 0 | 1 |
