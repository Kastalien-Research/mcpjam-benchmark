import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Budget, requestsPerTrial, USD, searchCap } from "../budget.ts";
import { bytes, elapsed, ensure, now, record, type Args, type Call } from "../core.ts";
import { connect } from "../mcp.ts";

export const exaTools = ["web_search_exa", "web_search_advanced_exa", "web_fetch_exa"];
export type Exchange = {
  path: string;
  body: Args;
  status: number;
  response: unknown;
  ms: number;
  cost: number;
  basis: "reported" | "estimate" | "reserved" | "blocked";
};
export type Wire = { call: Call; reply: unknown };

// Invalid arguments are part of an interaction. Only wrap an explicit
// server rejection before any upstream operation. Preserve the SDK's own
// text and tag this as a protocol error, distinct from returned content.
export function parameterError(error: unknown) {
  if (
    !(error instanceof Error) ||
    error.name !== "McpError" ||
    !("code" in error) ||
    error.code !== -32602 ||
    !error.message
  )
    return;
  return {
    protocolError: -32602 as const,
    isError: true as const,
    content: [{ type: "text", text: error.message }],
  };
}
export type Backend = (path: string, body: Args) => Promise<{ status: number; response: unknown }>;
const searchFields =
  "query type numResults category includeDomains excludeDomains startPublishedDate endPublishedDate startCrawlDate endCrawlDate includeText excludeText additionalQueries userLocation moderation contents".split(
    " ",
  );
const opts = ["text", "highlights", "context", "maxAgeHours", "livecrawlTimeout", "livecrawl"];
const subset = (o: Args, fields: string[]) => Object.keys(o).every((k) => fields.includes(k));
export type PagePolicy = (url: URL) => boolean;
const pilotPages: PagePolicy = (u) =>
  ["www.python.org", "python.org", "nodejs.org"].includes(u.hostname);
function official(url: unknown, permitted: PagePolicy) {
  if (typeof url !== "string") return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.port && !u.username && !u.password && permitted(u);
  } catch {
    return false;
  }
}
export function price(path: string, body: Args, permitted: PagePolicy = pilotPages) {
  if (bytes(JSON.stringify(body)) > 16384) return 0;
  if (path === "/search") {
    const n = body.numResults === undefined ? 10 : body.numResults;
    const mode = body.type === undefined ? "auto" : body.type;
    if (
      !subset(body, searchFields) ||
      typeof n !== "number" ||
      !Number.isInteger(n) ||
      n < 1 ||
      n > 10 ||
      typeof mode !== "string" ||
      !["auto", "fast", "lite", "instant"].includes(mode) ||
      typeof body.query !== "string" ||
      !body.query.trim() ||
      ("contents" in body && (!record(body.contents) || !subset(body.contents, opts)))
    )
      return 0;
    return ["lite", "instant"].includes(mode) ? 4_000_000 : searchCap;
  }
  if (
    path === "/contents" &&
    subset(body, ["urls", ...opts]) &&
    Array.isArray(body.urls) &&
    body.urls.length > 0 &&
    body.urls.length <= 3 &&
    body.urls.every((u) => official(u, permitted))
  ) {
    const count = Number(!!body.text) + Number(!!body.highlights);
    if (count > 0 && !("context" in body)) return count * body.urls.length * 1_000_000;
  }
  return 0;
}

export function exaBackend(apiKey: string, permitted: PagePolicy = pilotPages): Backend {
  return async (path, body) => {
    ensure(price(path, body, permitted) > 0, "Unsupported request");
    const result = await fetch("https://api.exa.ai" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
      redirect: "error",
    });
    const raw = await result.text();
    ensure(!raw.includes(apiKey), "Credential echoed by backend");
    if (!result.ok) return { status: result.status, response: { error: "Exa HTTP " + result.status } };
    return { status: result.status, response: JSON.parse(raw) };
  };
}

// A single metered upstream, also used by the server's supported base URL
// override. A blocked request never reaches Exa. Retries consume separate slots.
export class Gateway {
  readonly exchanges: Exchange[] = [];
  readonly wire: Wire[] = [];
  readonly backend: Backend;
  readonly budget: Budget;
  readonly permitted: PagePolicy;
  fatal = "";
  constructor(backend: Backend, budget: Budget, permitted: PagePolicy = pilotPages) {
    this.backend = backend;
    this.budget = budget;
    this.permitted = permitted;
  }
  async post(path: string, body: Args): Promise<{ status: number; response: unknown }> {
    const start = now(),
      estimate = price(path, body, this.permitted);
    const row: Exchange = {
      path,
      body,
      status: 400,
      response: { error: "Request outside study limits" },
      ms: 0,
      cost: 0,
      basis: "blocked",
    };
    this.exchanges.push(row);
    if (!estimate || this.exchanges.length > requestsPerTrial || this.fatal) {
      if (this.exchanges.length > requestsPerTrial)
        row.response = { error: "No service operations remaining" };
      return { status: row.status, response: row.response };
    }
    try {
      const settle = this.budget.reserve("exa" + path, estimate);
      row.cost = estimate;
      row.basis = "reserved";
      const result = await this.backend(path, body);
      row.status = result.status;
      row.response = result.response;
      const payload = row.response;
      const amount =
        record(payload) && record(payload.costDollars) ? payload.costDollars.total : undefined;
      if (typeof amount === "number" && Number.isFinite(amount) && amount >= 0) {
        row.cost = Math.round(amount * USD);
        row.basis = "reported";
        settle(row.cost);
      } else if (result.status === 200) {
        row.basis = "estimate";
        settle(row.cost);
      }
      if ([401, 402, 403, 429].includes(result.status) || result.status >= 500)
        this.fatal = "Exa HTTP " + result.status;
      if (result.status === 200 && (!record(payload) || !Array.isArray(payload.results)))
        this.fatal = "Malformed Exa response";
      return result;
    } catch {
      this.fatal = "Exa admission, transport or price failure";
      row.status = 502;
      row.response = { error: this.fatal };
      return { status: row.status, response: row.response };
    } finally {
      row.ms = elapsed(start);
    }
  }
}

export type Meter = Pick<Gateway, "wire" | "post" | "exchanges" | "fatal"> & { native?: boolean };
export type PackageSpec = {
  entry: string;
  names: string[];
  env: (base: string, nonce: string) => Record<string, string>;
  credential: "x-api-key" | "bearer" | "tavily";
};

export function exaServer(gateway: Meter) {
  return stdioServer(gateway, {
    entry: "exa-mcp-server/dist/stdio.cjs",
    names: exaTools,
    credential: "x-api-key",
    env: (base, nonce) => ({
      EXA_API_BASE_URL: base,
      EXA_API_KEY: nonce,
      ENABLED_TOOLS: exaTools.join(","),
    }),
  });
}

// A server sees a disposable local credential. Only allow the selected read
// tools into the model session. The parent admits and meters each actual POST.
export async function stdioServer(gateway: Meter, spec: PackageSpec) {
  const nonce = randomBytes(24).toString("hex");
  const server = createServer(async (req, res) => {
    res.setHeader("content-type", "application/json");
    try {
      ensure(
        req.method === "POST" &&
          (spec.credential === "x-api-key"
            ? req.headers["x-api-key"] === nonce
            : req.headers.authorization === "Bearer " + nonce),
        "Unauthorized loopback request",
      );
      let string = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        string += chunk;
        ensure(bytes(string) <= 131072, "Too large");
      }
      const body = JSON.parse(string);
      ensure(record(body), "Bad body");
      if (spec.credential === "tavily") {
        ensure(body.api_key === nonce, "Missing local authorization");
        delete body.api_key;
      }
      ensure(
        !string.includes(nonce) ||
          (spec.credential === "tavily" && !JSON.stringify(body).includes(nonce)),
        "Reflected credential",
      );
      const result = await gateway.post(req.url ?? "", body);
      res.statusCode = result.status;
      res.end(JSON.stringify(result.response));
    } catch {
      res.statusCode = 400;
      res.end('{"error":"Invalid local request"}');
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  ensure(address && typeof address !== "string", "No local address");
  const base = "http://127.0.0.1:" + address.port;
  const here = dirname(fileURLToPath(import.meta.url)),
    modules = join(here, "../../node_modules");
  const preload = join(here, "local-only.cjs");
  const transport = new StdioClientTransport({
    command: process.execPath,
    // Keep dotenv discovery in the installed package, away from project credentials.
    cwd: dirname(join(modules, spec.entry)),
    args: [
      "--permission",
      ...(process.allowedNodeEnvironmentFlags.has("--allow-net") ? ["--allow-net"] : []),
      "--allow-fs-read=" + modules,
      "--allow-fs-read=" + preload,
      "--require",
      preload,
      join(modules, spec.entry),
    ],
    env: {
      HOME: "",
      USER: "",
      LOGNAME: "",
      BENCHMARK_LOOPBACK: base,
      ...spec.env(base, nonce),
    },
    stderr: "ignore",
  });
  const shutdown = async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };
  try {
    const client = await connect(
      transport,
      (call, reply) => {
        ensure(!JSON.stringify(reply).includes(nonce), "Local authorization reflected");
        gateway.wire.push({ call, reply });
      },
      gateway.native,
    );
    const list = client.list.filter((t) => spec.names.includes(t.name));
    if (list.length !== spec.names.length) {
      await client.close();
      throw new Error("Missing search tools in " + client.list.map((t) => t.name).join(", "));
    }
    return {
      ...client,
      list,
      invoke: async (call: Call) => {
        ensure(spec.names.includes(call.name), "Tool outside study");
        const before = gateway.exchanges.length,
          prior = gateway.wire.length;
        try {
          return await client.invoke(call);
        } catch (error) {
          const reply = parameterError(error);
          if (
            !reply ||
            gateway.exchanges.length !== before ||
            gateway.wire.length !== prior ||
            gateway.fatal
          )
            throw error;
          ensure(!reply.content[0].text.includes(nonce), "Local authorization reflected");
          gateway.wire.push({ call, reply });
          return { output: reply.content[0].text, error: true };
        }
      },
      close: async () => {
        try {
          await client.close();
        } finally {
          await shutdown();
        }
      },
    };
  } catch (e) {
    await shutdown();
    throw e;
  }
}
