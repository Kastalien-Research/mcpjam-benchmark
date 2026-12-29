# Hosted connectivity checks · 29 December 2026

These checks used an anonymous HTTP MCP client from the development workspace. The client requested protocol version 2025-11-25. An actual Swarm may negotiate a different version and receive a different tool inventory. The checks used no model, login, benchmark prompts or third-party chat plugins.

| Hosted service | Discovery | Search check |
| --- | --- | --- |
| [Exa](https://exa.ai/mcp) | 2 tools | web_search_exa returned a W3C link. |
| [Firecrawl](https://docs.firecrawl.dev/mcp-server) | 3 tools | firecrawl_search returned a W3C link. |
| [Parallel](https://docs.parallel.ai/integrations/mcp/quickstart#tool-selection) | 2 tools with the study's URL filter | web_search returned a W3C link with the filter enabled. |
| [Context.dev](https://docs.context.dev/authentication) | 2 tools | search returned a tool error. Keyless access was unavailable for this request. The response requested OAuth or an API key. The URL in that response pointed to signup. |
| [Perplexity](https://github.com/perplexityai/modelcontextprotocol#remote-mcp-server) | HTTP 401 at initialization | No anonymous search attempted. |

The public query was “W3C CSS Grid Layout specification”. Each tool received its own native arguments. A W3C URL only demonstrates that a search returned a recognizable link. These calls say nothing about relative quality, price, speed or reliability. No errors here count as benchmark failures.

Run `node src/probe.ts` for anonymous discovery. Use `node src/probe.ts --smoke` to attempt the public query on services that initialize and advertise the expected search tool. Both commands print compact diagnostics. No session can fall back to this code during a Swarm.

Separate direct checks with bearer credentials listed only `web_search` and `web_fetch` on the filtered Parallel URL. Only the anonymous schemas included `client_model` and `session_id`. Perplexity listed `perplexity_search`, `perplexity_context`, `perplexity_ask`, `perplexity_reason` and `perplexity_research`. Adding `?tools=perplexity_search,perplexity_context` to the Perplexity URL still returned all five. These checks listed tools without invoking them. Verify the effective restrictions in the hosted client.

See [discovery.json](discovery.json) and [smoke.json](smoke.json) for the original observations and [providers.json](../configs/providers.json) for the exact endpoints. Before a scored launch, recheck from the saved authenticated environments, verify actual tool permissions, and record the plan tiers and quotas.
