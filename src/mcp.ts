import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { ensure, type Call, type Tools, type Tool } from "./core.ts";

export const runnerVersion = "0.1.0";

export async function connect(
  transport: Transport,
  observe?: (call: Call, result: unknown) => void,
  native = false,
): Promise<Tools> {
  const client = new Client({ name: "mcpjam-benchmark", version: runnerVersion });
  try {
    await client.connect(transport);
    const list: Tool[] = [];
    let cursor: string | undefined;
    do {
      const result = await client.listTools({ cursor });
      for (const t of result.tools)
        list.push({ name: t.name, description: t.description ?? "", parameters: t.inputSchema });
      cursor = result.nextCursor;
    } while (cursor);
    ensure(new Set(list.map((t) => t.name)).size === list.length, "Duplicate server tool");
    return {
      list,
      close: () => client.close(),
      invoke: async (call) => {
        const response = await client.callTool({ name: call.name, arguments: call.args }, undefined, {
          timeout: native ? 150_000 : 45_000,
        });
        observe?.(call, response);
        if (native) {
          // The typed response captured by observe is authoritative. The
          // v1 Tools interface still supplies a string for legacy clients.
          return { output: JSON.stringify(response), error: Boolean(response.isError) };
        }
        // The selected host policy is text blocks. Stop on a different content type.
        ensure(
          Array.isArray(response.content) &&
            response.content.length > 0 &&
            response.content.every((c) => c.type === "text" && typeof c.text === "string"),
          "Unsupported MCP content",
        );
        return {
          output: response.content.map((c) => c.text).join("\n"),
          error: Boolean(response.isError),
        };
      },
    };
  } catch (err) {
    await client.close();
    throw err;
  }
}

// An actual MCP client and server with an in-process transport to isolate the interface.
export async function localTools(
  list: Tool[],
  handler: (c: Call) => { output: string; error: boolean },
): Promise<Tools> {
  const server = new Server(
    { name: "controlled-search", version: runnerVersion },
    { capabilities: { tools: {} } },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: list.map(({ name, description, parameters }) => ({
      name,
      description,
      inputSchema: parameters,
    })),
  }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const result = handler({ name: params.name, args: params.arguments ?? {} });
    return { content: [{ type: "text", text: result.output }], isError: result.error };
  });
  const [host, service] = InMemoryTransport.createLinkedPair();
  await server.connect(service);
  const client = await connect(host);
  return {
    ...client,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}
