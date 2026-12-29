# Hosted connectivity checks · 29 December 2026

These checks used an anonymous HTTP MCP client from the development workspace. The client requested protocol version 2025-11-25. An actual Swarm may negotiate a different version and receive a different tool inventory. The checks used no model, login, benchmark prompts or third-party chat plugins.

| Hosted service | Discovery | Search check |
| --- | --- | --- |
| [Exa](https://exa.ai/mcp) | 2 tools | web_search_exa returned a W3C link. |
| [Firecrawl](https://docs.firecrawl.dev/mcp-server) | 3 tools | firecrawl_search returned a W3C link. |
| [Parallel](https://parallel.ai/mcp) | 6 tools | web_search returned a W3C link. |
| [Ninelayer](https://ninelayer.in/coding-agents) | HTTP 503 at initialization | No search attempted. The documented trailing-slash URL failed twice. The form without the slash also returned 503. The cause is unresolved. |
| [Context.dev](https://docs.context.dev/authentication) | 2 tools | search returned a tool error. Keyless access was unavailable for this request. The response requested OAuth or an API key. The URL in that response pointed to signup. |

The public query was “W3C CSS Grid Layout specification”. Each tool received its own native arguments. A W3C URL only demonstrates that a search returned a recognizable link. These calls say nothing about relative quality, price, speed or reliability. No errors here count as benchmark failures.

Run `node src/probe.ts` for discovery. Use `node src/probe.ts --smoke` to repeat the public query on the four services with known schemas. It skips Ninelayer until a working tool definition is available. Both commands print compact diagnostics. No session can fall back to this code during a Swarm.

See [discovery.json](discovery.json) and [smoke.json](smoke.json) for the original observations and [providers.json](../configs/providers.json) for the exact endpoints. Before a scored launch, recheck from the saved authenticated environments, verify actual tool permissions, and record the plan tiers and quotas.
