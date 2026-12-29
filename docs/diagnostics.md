# Hosted connectivity checks · 29 December 2026

## Anonymous discovery and search

These checks used an anonymous HTTP MCP client from the development workspace. The client requested protocol version 2025-11-25. An actual Swarm may negotiate a different version and receive a different tool inventory. The checks used no model, login, benchmark prompts or third-party chat plugins.

| Hosted service | Discovery | Search check |
| --- | --- | --- |
| [Exa](https://exa.ai/mcp) | 2 tools on the default URL | web_search_exa returned a W3C link. |
| [Firecrawl](https://docs.firecrawl.dev/mcp-server) | 3 tools | firecrawl_search returned a W3C link. |
| [Parallel](https://docs.parallel.ai/integrations/mcp/quickstart#tool-selection) | 2 tools on the earlier search and fetch URL | web_search returned a W3C link. This check predates the seven-tool selection. |
| [Context.dev](https://docs.context.dev/authentication) | 2 tools | search returned a tool error. Keyless access was unavailable for this request. The response requested OAuth or an API key. The URL in that response pointed to signup. |
| [Perplexity](https://github.com/perplexityai/modelcontextprotocol#remote-mcp-server) | HTTP 401 at initialization | No anonymous search attempted. |

The public query was “W3C CSS Grid Layout specification”. Each tool received its own native arguments. A W3C URL only demonstrates that a search returned a recognizable link. These calls say nothing about relative quality, price, speed or reliability. No errors here count as benchmark failures.

Run `node src/probe.ts` for anonymous discovery. Use `node src/probe.ts --smoke` to attempt the public query on services that initialize and advertise the expected search tool. Both commands print compact diagnostics. No session can fall back to this code during a Swarm.

## Authenticated connections

All five saved connections passed validation in a private MCPJam project on 29 December. Each environment resolved to one server with the same client configuration and model. The runner checked the Secret Manager versions. Two reads of the hosted tool definitions agreed. These checks made no authenticated search or research calls and started zero Swarm sessions.

| Server | Listed | Model eligible | What changed and why |
| --- | ---: | ---: | --- |
| [Exa](https://exa.ai/mcp) | 4 | 4 | Restored the authenticated default. Search and fetch sit alongside `agent_run` and `agent_run_status`. Starting a research job is part of the product. |
| [Firecrawl](https://docs.firecrawl.dev/mcp-server) | 41 | 38 | Kept native web, specialist, map, scrape, batch and crawl tools. Three tools declare app-only visibility. The [search profile](https://github.com/firecrawl/firecrawl-mcp-server/blob/main/docs/search-profile.md) returned HTTP 401 with the study key in both bearer and API key headers, tested separately. |
| [Parallel](https://docs.parallel.ai/integrations/mcp/quickstart#tool-selection) | 7 | 7 | Restored research, decisions, vertical discovery, vertical search and image search alongside search and fetch. Excluded four monitoring tools using the native selector. |
| [Context.dev](https://docs.context.dev/optimization/agent-feedback) | 6 | 6 | `read_only=true` removed feedback. Search, scrape, map, enrich, answer and usage remain. |
| [Perplexity](https://github.com/perplexityai/modelcontextprotocol#available-tools) | 5 | 5 | Retained search, context, ask, reason and research. |
| **Total** | **63** | **60** | Tool counts describe exposure. They carry no score. |

Model eligibility is inferred from the definitions and the inspected client’s visibility setting. App-only entries were `firecrawl_provider_directory`, `firecrawl_recommended_providers` and `firecrawl_usage_dashboard`. Actual execution permissions and paid quotas were not tested.

The [tool-by-tool review](tool-permissions-2026-12-29.csv) lists the recommendation, visibility, provider hints and reason for each of the 63 tools.

### How to interpret the review

- **Use for the task.** Let the assistant choose native retrieval, research, reasoning or synthesis. Job creation, polling, grouped searches and public page navigation can all be relevant. Limit identifiers and data to this conversation. Include time and charges for on-demand work. Never reuse another session’s results.
- **Keep separate.** The review classified 13 model-eligible tools outside these tasks. Firecrawl exposes eight monitor operations, account usage, batch export, feedback and shared skill edits. Context.dev exposes workspace usage. Treat them as available even though the protocol excludes those activities.
- **Check inputs.** A tool name or annotation can hide material differences. For example, [Parallel’s advanced fetch](https://docs.parallel.ai/extract/modes) may interact with a page. A Firecrawl batch may fan out into many operations. Avoid form submissions, private profiles, outside connectors and unrelated jobs. A destructive flag on a stop operation can describe closing the session’s own job.
- **Confirm the operating conditions.** The [Swarm goal-run request](https://github.com/MCPJam/inspector/blob/ea1511f37165b2c462799dd08887727c0b8c00b3/docs/reference/openapi.json#L28238-L28263) selects environments and exposes no per-tool allowlist. Neither a prompt nor the local review flag enforces one. Where account state matters, isolate the credentials or use provider controls before a live test. Check funding, limits and the approved scope of work.

See [discovery.json](discovery.json) and [smoke.json](smoke.json) for the earlier anonymous observations. Use [providers.json](../configs/providers.json) and `node src/cli.ts inspect` for the current authenticated setup. The latter prints the complete names and separates app-only, potential write, destructive and missing read-only hints. Recheck the returned definitions on change.
