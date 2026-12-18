import { bytes, digest, ensure, read, save, type Tool } from "../core.ts";
import { type Provider } from "../services/providers.ts";
import { openArchives, type Archive } from "../terra/archive.ts";
import { request, type Request } from "../terra/model.ts";
import { question, type Channel } from "../terra/protocol.ts";
import { present } from "../terra/judge.ts";
import { workspace } from "../terra/workspace.ts";
import { free } from "../terra/controls.ts";
import { inventorySteps, session } from "./inventory.ts";
import { livePacket, replayLive, type Inventory } from "./live.ts";
import { requestFor } from "./engine.ts";

const size = (v: unknown) => bytes(JSON.stringify(v));
const batches = () => [1, 2].map((n) => read<Inventory>("evidence/comparison/inventory" + n + ".json"));

// Use the actual inventories to bind tool lists to all published first requests.
// Counterfactual direct renderings stay on the observer side.
export function reduceBytes(records: Inventory[]) {
  const menus: { p: Provider; channel: Channel; tools: Tool[] }[] = [];
  const deliveries = [];
  for (const batch of records) {
    replayLive(batch);
    for (const [i, packet] of batch.packets.entries()) {
      const { trace } = read<{ trace: Parameters<typeof livePacket>[0] }>(
        "runs/" + batch.label + "/" + i + ".json",
      );
      ensure(digest(livePacket(trace)) === digest(packet), "Unexpected inventory trace");
      const { provider: p, channel } = packet.job;
      const found = menus.find((m) => m.p === p && m.channel === channel);
      if (found) ensure(digest(found.tools) === packet.toolsHash, "Tool drift between trials");
      else menus.push({ p, channel, tools: trace.tools });
      if (channel !== "mcp") continue;
      for (const a of trace.actions.flat()) {
        if (!a.reply) continue;
        ensure(
          !a.error && a.exchanges.length === 1 && a.exchanges[0].status === 200,
          "Expected one successful exchange",
        );
        const direct = present(p, "api", session(packet.job), {
          ...a,
          name: "api_post",
          reply: undefined,
        });
        const native = present(p, "mcp", session(packet.job), a);
        deliveries.push({
          p,
          tool: a.name,
          trace: packet.traceHash,
          call: digest(a.callId),
          rawHash: digest(a.exchanges[0].response),
          resultHash: digest(a.reply),
          deliveryHash: native.deliveryHash,
          directHash: direct.deliveryHash,
          upstream: size(a.exchanges[0].response),
          native: size(a.reply),
          direct: bytes(direct.body),
          mcp: bytes(native.body),
        });
      }
    }
  }
  return { menus, deliveries, seal: digest([menus, deliveries]) };
}
export type Overhead = ReturnType<typeof reduceBytes>;

export function replayOverhead(data: Overhead, prior: Archive[], records: Inventory[]) {
  const { menus, deliveries } = data;
  ensure(data.seal === digest([menus, deliveries]) && menus.length === 8, "Wrong overhead capture");
  const menu = (p: Provider, channel: Channel) => {
    const entry = menus.find((m) => m.p === p && m.channel === channel);
    ensure(entry, "Missing tool menu");
    return entry.tools;
  };
  const rows: ReturnType<typeof opening>[] = [];
  function opening(
    p: Provider,
    task: string,
    round: number,
    channel: Channel,
    req: Request,
    hash: string,
    tokens: number,
  ) {
    ensure(digest(req) === hash && Number.isSafeInteger(tokens) && tokens > 0, "Opening request drift");
    const { tools, ...other } = req;
    return {
      p,
      task,
      round,
      channel,
      requestHash: hash,
      otherHash: digest(other),
      menuBytes: size(tools),
      tokens,
    };
  }
  for (const a of prior) {
    const design = a.manifest.design;
    if (design.mode !== "live") continue;
    for (const packet of a.packets) {
      const { provider: p, task, channel } = packet.report,
        first = packet.turns[0];
      const input = [{ role: "user", content: question(task, 0) }];
      const req = request(p, task, 0, menu(p, channel), input);
      rows.push(opening(p, task, design.round, channel, req, first.requestHash, first.usage.input));
    }
  }
  let index = 0;
  for (const batch of records)
    for (const packet of batch.packets) {
      const { provider: p, channel, round } = packet.job;
      const tools = menu(p, channel);
      ensure(digest(tools) === packet.toolsHash, "Tool list mismatch");
      const step = inventorySteps(packet.job, tools)[0],
        first = packet.turns[0];
      rows.push(
        opening(
          p,
          "inventory",
          round,
          channel,
          requestFor(step, step.input),
          first.hash,
          first.usage.input,
        ),
      );
      if (channel !== "mcp") continue;
      for (const call of packet.turns.flatMap((t) => t.calls)) {
        if (!call.requests.length) continue;
        const r = deliveries[index++];
        ensure(
          r &&
            r.p === p &&
            r.trace === packet.traceHash &&
            r.tool === call.name &&
            call.callHash === r.call &&
            call.requests.length === 1 &&
            call.requests[0].responseHash === r.rawHash &&
            call.deliveryHash === r.deliveryHash &&
            [r.native, r.upstream, r.mcp, r.direct].every((n) => Number.isSafeInteger(n) && n > 0),
          "Broken delivery link",
        );
      }
    }
  ensure(index === deliveries.length, "Extra delivery");
  const firstTurns = rows
    .filter((x) => x.channel === "api")
    .map((a) => {
      const matches = rows.filter(
        (b) => b.channel === "mcp" && a.p === b.p && a.task === b.task && a.round === b.round,
      );
      const m = matches[0];
      ensure(matches.length === 1 && m.otherHash === a.otherHash, "Unmatched initial request");
      return {
        p: a.p,
        task: a.task,
        round: a.round,
        otherHash: a.otherHash,
        apiHash: a.requestHash,
        mcpHash: m.requestHash,
        apiMenuBytes: a.menuBytes,
        mcpMenuBytes: m.menuBytes,
        apiInput: a.tokens,
        mcpInput: m.tokens,
        additional: m.tokens - a.tokens,
      };
    });
  ensure(
    firstTurns.length * 2 === rows.length &&
      new Set(firstTurns.map((x) => JSON.stringify([x.p, x.task, x.round]))).size === firstTurns.length,
    "Missing or duplicate opening pair",
  );
  return { firstTurns, deliveries };
}
// Verify the stored menu evidence with its own controls. Only return research
// openings to the study, one row for each real API/MCP pair.
export function researchOpenings(research: Archive[]) {
  const data = read<Overhead>("evidence/comparison/overhead.json");
  const { firstTurns } = replayOverhead(data, research, batches());
  return firstTurns.filter((turn) => turn.task !== "inventory");
}
if (import.meta.main) {
  const op = process.argv[2],
    file = "evidence/comparison/overhead.json",
    records = batches();
  const data = op === "export" ? reduceBytes(records) : read<Overhead>(file);
  records.forEach(replayLive);
  const { firstTurns, deliveries } = replayOverhead(data, openArchives(), records);
  if (op === "private")
    ensure(digest(reduceBytes(records)) === digest(data), "Different private lengths");
  if (op === "packages")
    for (const m of data.menus) {
      const host = await workspace(
        m.p,
        m.channel,
        async () => {
          throw Error("Unexpected retrieval");
        },
        free,
      );
      try {
        ensure(digest(host.list) === digest(m.tools), "Changed installed menu");
      } finally {
        await host.close();
      }
    }
  if (op === "export") save(file, data);
  console.log(
    firstTurns.length,
    "opening request pairs and",
    deliveries.length,
    "same-response inventory renderings verified.",
  );
}
