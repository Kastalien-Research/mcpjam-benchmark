# Hosted connectivity checks · 29 December 2026

## Anonymous discovery and search

These checks used an anonymous HTTP MCP client from the development workspace. The client requested protocol version 2025-11-25. An actual Swarm may negotiate a different version and receive a different tool inventory. The checks used no model, login, benchmark prompts or third-party chat plugins.

| Hosted service | Discovery | Search check |
| --- | --- | --- |
| [Exa](https://exa.ai/mcp) | 2 tools on the original unfiltered URL | web_search_exa returned a W3C link before the authenticated URL was narrowed. |
| [Firecrawl](https://docs.firecrawl.dev/mcp-server) | 3 tools | firecrawl_search returned a W3C link. |
| [Parallel](https://docs.parallel.ai/integrations/mcp/quickstart#tool-selection) | 2 tools with the study's URL filter | web_search returned a W3C link with the filter enabled. |
| [Context.dev](https://docs.context.dev/authentication) | 2 tools | search returned a tool error. Keyless access was unavailable for this request. The response requested OAuth or an API key. The URL in that response pointed to signup. |
| [Perplexity](https://github.com/perplexityai/modelcontextprotocol#remote-mcp-server) | HTTP 401 at initialization | No anonymous search attempted. |

The public query was “W3C CSS Grid Layout specification”. Each tool received its own native arguments. A W3C URL only demonstrates that a search returned a recognizable link. These calls say nothing about relative quality, price, speed or reliability. No errors here count as benchmark failures.

Run `node src/probe.ts` for anonymous discovery. Use `node src/probe.ts --smoke` to attempt the public query on services that initialize and advertise the expected search tool. Both commands print compact diagnostics. No session can fall back to this code during a Swarm.

## Authenticated connections

We loaded the keys from Secret Manager and verified each saved connection in a private MCPJam project. All five environments resolved to the same client configuration and model, with one provider each. The checks validated connectivity and listed tools. They started zero Swarm sessions and made no authenticated search calls.

| Server | Tools listed in MCPJam | Observed scope |
| --- | ---: | --- |
| Exa | 2 | The [two-tool selection](https://github.com/exa-labs/exa-mcp-server#readme) removed `agent_run` and `agent_run_status`. |
| Firecrawl | 41 | The API-key endpoint included monitors, batch jobs and other operations. The search-only endpoint returned HTTP 401 with the same bearer key. |
| Parallel | 2 | Only `web_search` and `web_fetch`. Only anonymous schemas included `client_model` and `session_id`. |
| Context.dev | 7 | Search and scrape plus enrich, usage, map, answer and feedback. |
| Perplexity | 5 | Search and context plus ask, reason and research. |

Adding a two-tool query to the Firecrawl, Context.dev and Perplexity URLs did not narrow their lists. Verify actual permissions before enabling the study. Tool discovery alone cannot establish account tier, available credit or which calls a client can execute.

See [discovery.json](discovery.json) and [smoke.json](smoke.json) for the original anonymous observations and [providers.json](../configs/providers.json) for current endpoints. Before a scored launch, recheck from the saved authenticated environments and record the plan tiers and quotas.
