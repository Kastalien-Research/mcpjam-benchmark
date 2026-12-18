import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ensure } from "../core.ts";
import { csv as openingCsv } from "../comparison/report.ts";
import { USD } from "../budget.ts";
import { providers } from "../services/providers.ts";
import {
  fullStudy,
  families,
  archiveDir,
  costTable,
  resources,
  rounds,
  points,
  sensitivity,
  serviceGroups,
  tasks,
} from "./full.ts";
import { csv, summary, dollars, taskNames, services, type Pair } from "./results.ts";
import { fieldReport, standalone, table } from "./report.ts";

function report(rows: Pair[], menu: Record<string, string>) {
  const s = summary(rows),
    t = summary(rows, "reviewed");
  const original = rows.filter((d) => archiveDir(d.batch) === "terra"),
    added = rows.filter((d) => archiveDir(d.batch) === "terra-full");
  const list = rows.flatMap((d) => [d.api, d.mcp]);
  const api = resources(rows, "api"),
    mcp = resources(rows, "mcp");
  const values = (v: typeof s) =>
    `API **${v.api}/${v.n}**, MCP **${v.mcp}/${v.n}** (${points(v.difference)} percentage points for MCP)`;
  const matched = rows.flatMap((d) => d.mcp.comparison!.fields);
  return [
    "# Web search through MCP · Eight research tasks",
    "",
    "[PDF brief](brief.pdf) · [Interactive evidence](index.html) · [Adjust task weights](services-mix.html) · [All attempts](runs.csv) · [Batches](batches.csv) · [Reproduction](../../docs/terra-full.md)",
    "",
    "How often can the same agent make a correct, verifiable decision using a service’s MCP server compared with the service’s direct API?",
    "",
    "GPT-6.1 Terra completed 128 live attempts in 64 pairs. Each of eight tasks ran on all four services twice. Both paths started fresh each time. The second round reversed their order.",
    "",
    "- Original evidence rule — " + values(s) + ".",
    "- Expanded evidence rule — " + values(t) + ".",
    `- Correct values and decision before checking citations and search policy — ${s.correct}/${2 * s.n}. The expanded rule accepted ${list.filter((a) => !a.primary && a.reviewed).length} additional submissions on the same answers and citations.`,
    "",
    "A pass requires two valid structured submissions, three correct values supported by the specified sources at the time of submission, a correct decision and any required search restriction. A missing value needs affirmative evidence of noncollection. The follow-up stays hidden until the first answer is submitted.",
    "",
    "## Each server against its own direct API",
    "",
    table([...serviceGroups(rows), ["All", rows]]),
    "",
    "API only and MCP only count pairs where just that path passed. The server reports list every miss and its evidence. Only compare paths within the same service. The four task families were deliberately selected and repeats share source pages.",
    "",
    "## Cost of supported research",
    "",
    costTable([...serviceGroups(rows), ["All", rows]]),
    "",
    `Across all attempts the runner priced ${s.requests} service requests, including ${s.estimated} estimated charges. The gateway blocked ${s.blocked} requests. There were ${api.errors} API and ${mcp.errors} MCP tool errors. It delivered ${s.large} tool messages over the previous 12 KiB threshold. Peak input to one generation was ${s.peak.toLocaleString("en-US")} tokens. See [resource and price assumptions](../../docs/terra.md#limits-and-money).`,
    "",
    "## What can we attribute to the interface?",
    "",
    "All three misses under the expanded rule were [Tavily API citations](tavily.md#review-of-every-miss). A Python.org URL used HTTP. A Node.js URL omitted the /en/ segment. A BLS archive URL included the query string `?cpi_press.t1.htm=`. Each selected passage contained the correct information. Both frozen rules rejected these source addresses. We retained all three misses.",
    "",
    `Before retrieval, only the tool definitions differed within each of the [64 opening request pairs](openings.csv). The change in input tokens for MCP relative to direct API was ${providers.map((p) => services[p] + " " + menu[p]).join(", ")}. These differences apply to the enabled tools and this host’s direct API descriptions.`,
    "",
    `For the ${s.calls} MCP calls with successful service responses, we also rendered those same responses for the direct client. We checked each required fact once by its deadline using the expanded rule, independently of what the agent cited. The underlying records contained ${s.upstream}/${3 * s.n} required facts. The direct rendering exposed ${s.directFacts} and the MCP rendering exposed ${s.mcpFacts}. Of the individual facts, ${matched.filter((f) => f.direct && !f.mcp).length} appeared only in the direct view and ${matched.filter((f) => f.mcp && !f.direct).length} only in MCP.`,
    "",
    "This check isolates delivery for the replies obtained through MCP. Live agents can choose different queries, retrieve different records or select different citations. A live disagreement alone cannot identify a server defect. Availability of these particular facts says nothing about other fields a later task might require.",
    "",
    "## All eight research tasks",
    "",
    table(tasks.map((task) => [taskNames[task], rows.filter((d) => d.task === task)])),
    "",
    "## Sensitivity to task selection",
    "",
    "Each row drops one family and retains both rounds on the other three. Differences are percentage points. Repetitions on the same pages are correlated.",
    "",
    sensitivity(rows),
    "",
    "## Order and collection history",
    "",
    table([
      ...rounds(rows),
      ["API first", rows.filter((d) => d.first === "api")],
      ["MCP first", rows.filter((d) => d.first === "mcp")],
      ["First four tasks", original],
      ["Remaining four tasks", added],
    ]),
    "",
    `The [first four tasks](../../evidence/terra/index.json) cost ${dollars(summary(original).cost)} across both rounds. The [other four](../../evidence/terra-full/index.json) cost ${dollars(summary(added).cost)}. Total live cost was **${dollars(s.cost)}**. The frozen transport check, other diagnostics and prior model runs are excluded. The [schedule](../../docs/terra-full-plan.md) describes the collection order.`,
    "",
    "The [expanded evidence rule](../../docs/terra-review.md) was calibrated on the first 16 pairs and frozen before the first four tasks were repeated. It was already fixed for all 32 pairs on the remaining four tasks. The original rule remains primary. Neither score estimates a general provider ranking.",
    "",
  ].join("\n");
}

export function mix(rows: Pair[]) {
  const data = Object.fromEntries(
    providers.map((p) => [
      p,
      families.map(([, members]) => {
        const group = rows.filter((d) => d.provider === p && members.includes(d.task));
        const a = summary(group),
          b = summary(group, "reviewed");
        ensure(a.n === 4, "Missing workload cell");
        return {
          n: a.n,
          primary: [a.api, a.mcp],
          reviewed: [b.api, b.mcp],
          charges: [resources(group, "api").charge, resources(group, "mcp").charge],
        };
      }),
    ]),
  );
  return readFileSync(new URL("./mix.html", import.meta.url), "utf8").replace("<!--MIX-->", () =>
    JSON.stringify({ data, families: families.map(([name]) => name) }),
  );
}

export function fullFiles() {
  const { rows, live, frozenCost, openings, menu } = fullStudy();
  const batches = [
    "batch,source,round,attempts,usd,completionHash",
    ...live.map(({ manifest: { design: d }, complete, packets }) =>
      [
        d.label,
        `evidence/${archiveDir(d.label)}/${d.label}.json`,
        d.round,
        packets.length,
        complete.charge / USD,
        complete.hash,
      ].join(","),
    ),
    "",
  ].join("\n");
  return {
    "README.md": report(rows, menu),
    "index.html": standalone(rows, frozenCost, tasks, menu),
    "openings.csv": openingCsv(openings),
    "services-mix.html": mix(rows),
    "runs.csv": csv(rows, true),
    "batches.csv": batches,
    ...Object.fromEntries(
      providers.map((p) => [
        p + ".md",
        fieldReport(
          p,
          rows.filter((d) => d.provider === p),
          menu[p],
        ),
      ]),
    ),
  };
}

if (import.meta.main) {
  const [mode] = process.argv.slice(2);
  ensure(!mode || mode === "write", "Use write to regenerate");
  const target = "reports/web-search";
  const files = fullFiles();
  if (mode) mkdirSync(target, { recursive: true });
  for (const [name, body] of Object.entries(files)) {
    const file = join(target, name);
    if (mode) writeFileSync(file, body);
    else ensure(readFileSync(file, "utf8") === body, "Stale web search result " + name);
  }
  console.log(
    mode ? "Wrote" : "Verified",
    "all 128 Terra research attempts, 64 matched pairs and",
    Object.keys(files).length,
    "web search files.",
  );
}
