import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Budget, searchCap } from "../budget.ts";
import { bytes, digest, ensure, record } from "../core.ts";
import { visible } from "../agent.ts";
import { exaServer, Gateway } from "../live/gateway.ts";
import { fixture, query, type Capture } from "./capture.ts";

// Send the same upstream object through the current published tool. The
// gateway is local and has no credentials. It can only replay this capture.
export async function probe(c: Capture) {
  const f = fixture(c);
  const meter = new Budget(mkdtempSync(join(tmpdir(), "format-test-")), "local", searchCap);
  const gateway = new Gateway(async () => ({ status: 200, response: c.exchange.response }), meter);
  try {
    const server = await exaServer(gateway);
    try {
      const { output, error } = await server.invoke({
        name: "web_search_advanced_exa",
        args: {
          query: query.query,
          type: query.type,
          numResults: query.numResults,
          includeDomains: query.includeDomains,
          contextMaxCharacters: query.contents.context.maxCharacters,
          textMaxCharacters: query.contents.text.maxCharacters,
        },
      });
      ensure(
        !error && gateway.exchanges.length === 1 && gateway.exchanges[0].path === "/search",
        "Current server could not replay the fixture",
      );
      const canonical = (body: unknown): unknown =>
        record(body)
          ? Object.fromEntries(
              Object.keys(body)
                .sort()
                .map((k) => [k, canonical(body[k])]),
            )
          : body;
      ensure(
        digest(canonical(gateway.exchanges[0].body)) === digest(canonical(c.exchange.body)),
        "Query changed in transit",
      );
      const heading =
        "Python 3.12.10 was the last full bugfix release of Python 3.12 with binary installers";
      const display = visible(output, 12288);
      return {
        source: f.hash,
        version: "3.5.1",
        queryHash: digest(query),
        replyHash: digest(output),
        bytes: {
          full: bytes(f.full),
          historical: bytes(f.compact),
          current: bytes(output),
          display: bytes(display),
        },
        hasInstallerSentence: {
          full: f.full.includes(heading),
          historical: f.compact.includes(heading),
          current: output.includes(heading),
          display: display.includes(heading),
        },
      };
    } finally {
      await server.close();
    }
  } finally {
    meter.close();
  }
}
