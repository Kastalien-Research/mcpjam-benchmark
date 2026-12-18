import { digest, ensure, record, read, save, type Args, type Tool } from "../core.ts";
import { config } from "../services/providers.ts";
import { workspace } from "../terra/workspace.ts";
import { free } from "../terra/controls.ts";
import { modes, sample, type Mode } from "./omission.ts";

// These test request transmission alone. A loopback fixture cannot tell us
// whether an index honors constraints, or whether an agent discovers them.
export function constraints(mode: Mode): Args {
  const domains = ["nodejs.org"],
    start = "2024-12-01",
    end = "2024-12-31";
  switch (mode) {
    case "advanced":
    case "exa":
      return { includeDomains: domains, startPublishedDate: start, endPublishedDate: end };
    case "firecrawl":
      return { includeDomains: domains, tbs: "cdr:1,cd_min:12/1/2024,cd_max:12/31/2024" };
    case "tavily":
      return { include_domains: domains, start_date: start, end_date: end };
    case "perplexity":
      return {
        search_domain_filter: domains,
        search_after_date_filter: "12/01/2024",
        search_before_date_filter: "12/31/2024",
      };
  }
}
function offered(tool: Tool, mode: Mode) {
  const props = tool.parameters.properties;
  ensure(record(props), "Missing input properties");
  return Object.fromEntries(
    Object.entries(constraints(mode)).filter(([name]) => Object.hasOwn(props, name)),
  );
}
export async function testControls() {
  const records = [];
  for (const mode of modes) {
    const { p, name, raw } = sample(mode, 1);
    const query = "Node.js release";
    for (const channel of ["api", "mcp"] as const) {
      const host = await workspace(
        p,
        channel,
        async () => ({ status: 200, response: structuredClone(raw) }),
        free,
      );
      try {
        const tool = host.list.find((t) => t.name === (channel === "api" ? "api_post" : name))!;
        const body = { query, ...(channel === "api" ? constraints(mode) : offered(tool, mode)) };
        const args = channel === "api" ? { path: config[p].search, body } : body;
        const [call] = await host.invoke([
          { call_id: "controls", name: tool.name, arguments: JSON.stringify(args) },
        ]);
        ensure(
          !call.error && call.exchanges.length === 1 && call.exchanges[0].status === 200,
          "Unverified constraint request",
        );
        const e = call.exchanges[0];
        records.push({
          p,
          mode,
          channel,
          version: config[p].version,
          tool,
          body,
          path: e.path,
          sent: e.body,
        });
      } finally {
        await host.close();
      }
    }
  }
  return { records, seal: digest(records) };
}
export type Controls = Awaited<ReturnType<typeof testControls>>;
export function compareControls({ records, seal }: Controls) {
  ensure(seal === digest(records) && records.length === modes.length * 2, "Invalid controls");
  return modes.map((mode, i) => {
    const expected = constraints(mode),
      { p, name } = sample(mode, 1);
    const fields = Object.keys(expected);
    function check(j: number) {
      const { tool, body, sent, path, channel, version, ...r } = records[2 * i + j];
      ensure(
        channel === (j ? "mcp" : "api") &&
          r.mode === mode &&
          r.p === p &&
          version === config[p].version &&
          tool.name === (j ? name : "api_post") &&
          path === config[p].search &&
          sent.query === body.query &&
          digest(body) === digest({ query: "Node.js release", ...(j ? offered(tool, mode) : expected) }),
        "Wrong control request",
      );
      return fields.map((k) =>
        !Object.hasOwn(body, k)
          ? "absent"
          : Object.hasOwn(sent, k) && digest(sent[k]) === digest(expected[k])
            ? "sent"
            : "changed",
      );
    }
    const api = check(0),
      mcp = check(1);
    ensure(
      api.every((v) => v === "sent"),
      "Direct control failed",
    );
    return {
      p,
      mode,
      fields,
      api,
      mcp,
      domain: mcp[0] === "sent",
      dates: mcp.slice(1).every((v) => v === "sent"),
    };
  });
}
if (import.meta.main) {
  const path = "evidence/comparison/controls.json";
  const data = process.argv[2] === "export" ? await testControls() : read<Controls>(path);
  console.log(compareControls(data));
  if (process.argv[2] === "export") save(path, data);
  if (process.argv[2] === "packages") {
    const repeat = await testControls();
    ensure(
      digest(compareControls(data)) === digest(compareControls(repeat)),
      "Changed parameter forwarding",
    );
  }
}
