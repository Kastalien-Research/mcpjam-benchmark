import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ensure } from "../core.ts";
import { openArchives, type Archive } from "./archive.ts";
import {
  pairs,
  checkCore,
  goals,
  summary,
  taskNames,
  services,
  csv,
  dollars,
  type Pair,
  type Assignment,
} from "./results.ts";
import { config, providers, type Provider } from "../services/providers.ts";
import { archiveDir, costTable, outcomeNote, rounds } from "./full.ts";

const outcome = (a: boolean, b: boolean) => (a ? (b ? "Both" : "API only") : b ? "MCP only" : "Neither");
const label = (d: Pair) => taskNames[d.task] + " · " + d.round;
const status = (ok: boolean) => (ok ? "Pass" : "Miss");
const section = (name: string, rows: Pair[]) => {
  const s = summary(rows),
    t = summary(rows, "reviewed");
  return (
    "| " +
    [
      name,
      s.n,
      s.both,
      s.apiOnly,
      s.mcpOnly,
      s.neither,
      s.api + "/" + s.n,
      s.mcp + "/" + s.n,
      t.api + "/" + s.n,
      t.mcp + "/" + s.n,
      dollars(s.cost),
    ].join(" | ") +
    " |"
  );
};
export function table(groups: [string, Pair[]][]) {
  return [
    "| Group | Pairs | Both | API only | MCP only | Neither | API | MCP | API¹ | MCP¹ | Cost |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ...groups.filter(([, rows]) => rows.length).map(([name, rows]) => section(name, rows)),
    "",
    "¹ The last two score columns accept the documented alternatives for SQLite, Node.js and BLS under the [expanded check](../../docs/terra-review.md). Other counts use the original rule.",
  ].join("\n");
}

const observations = {
  exa: "On the first employment task, both paths cited the same unemployment-rate row from Summary table A. The original rule expected prose. The table includes both the rate and the month, even in the shortened MCP result. The expanded check accepts the cited cell while still requiring separate evidence for the October gap.",
  firecrawl:
    "On the first employment task the MCP session accumulated 250,502 input tokens. Its largest request used 121,699. Both paths passed the original checks. The earlier host’s 64,000-token cumulative cap would have hit this workload. On the Node.js task the API cited a version-specific title, which the original status check rejected.",
  tavily:
    "On the first SQLite task the MCP agent selected patch-specific headings for two dates. Those citations contained the exact version and date, even though the original rule recognized only the page title. Both paths passed the original check when their order reversed.",
  perplexity:
    "The first employment pair exposed two representation issues. The API cited the embedded version of the official August release. The MCP agent cited the opening December sentence. Both gave the correct rate. The expanded rule checks that exact alternate URL and the full rate-and-month clause.",
};
const nextChecks = {
  exa: "Test whether a server preserves rows and their column headers when a requested table is longer than the default extract. Measure how often an additional fetch restores a lost association.",
  firecrawl:
    "Repeat large-document tasks with the same upstream pages and compare full-page delivery with an explicitly requested section. Track whether lower input volume preserves the cited row, source URL and decision.",
  tavily:
    "Compare passage selection when a title and multiple patch notes mention adjacent versions. Include prior changes as deliberate distractors. Record whether the model selects the right version, section and source.",
  perplexity:
    "Compare canonical and embedded archive pages with identical source data, and introduce a second release with a different value. Require evidence of the specific reporting month on each path.",
};
export function fieldReport(p: Provider, rows: Pair[], openingDelta?: string) {
  const full = openingDelta !== undefined;
  const s = summary(rows),
    m = rows[0].mcp;
  const lines = [
    "# " + services[p] + " · paired search report",
    "",
    "[Full comparison](README.md) · [Interactive evidence](index.html) · [Method](../../docs/terra.md)",
    "",
    "GPT-6.1 Terra used the direct " +
      services[p] +
      " API and " +
      config[p].packageName +
      "@" +
      m.version +
      " on " +
      rows.length +
      " matched jobs. This is a small sample on one host.",
    "",
    ...(full
      ? [
          outcomeNote(rows),
          "",
          `Before retrieval, MCP added ${openingDelta} input tokens per [opening request](openings.csv). We verified that everything except the tool definitions matched within each pair. Later costs include the agent’s retrieval choices.`,
          "",
        ]
      : []),
    observations[p],
    "",
    full
      ? table([["All", rows], ...rounds(rows)])
      : table([
          ["All", rows],
          ["Core", rows.filter((x) => x.cohort === "core")],
          ["Extension", rows.filter((x) => x.cohort === "extension")],
          ["Reversed order", rows.filter((x) => x.cohort === "reversed")],
        ]),
    "",
    ...(full
      ? ["## Cost per fully supported completion", "", costTable([[services[p], rows]]), ""]
      : []),
    "## Did the server path preserve the required evidence?",
    "",
    "Across " +
      s.calls +
      " MCP calls with successful service responses, the original data contained " +
      s.upstream +
      " of " +
      3 * s.n +
      " required facts by their deadlines. The direct rendering of those same responses exposed " +
      s.directFacts +
      ". The actual server path exposed " +
      s.mcpFacts +
      ". This diagnostic uses the expanded evidence check. It holds retrieved data fixed and says nothing about facts the agent never requested.",
    "",
    "Across these calls the same service data occupied " +
      rows.reduce((s, d) => s + d.mcp.comparison!.directBytes, 0).toLocaleString("en-US") +
      " bytes in the direct host and " +
      rows.reduce((s, d) => s + d.mcp.comparison!.mcpBytes, 0).toLocaleString("en-US") +
      " bytes on the MCP path, including host-added references. The complete live sessions cost " +
      dollars(rows.reduce((s, d) => s + d.api.charge, 0)) +
      " through the API and " +
      dollars(rows.reduce((s, d) => s + d.mcp.charge, 0)) +
      " through MCP. Session costs also reflect differences in requests, cached input and reasoning.",
    "",
    "## Individual pairs",
    "",
    "| Task · round | First | Original | Alternate | Requests API / MCP | Total input API / MCP | Cost API / MCP |",
    "|---|---|---|---|---:|---:|---:|",
    ...rows.map(
      (d) =>
        "| " +
        [
          label(d),
          d.first.toUpperCase(),
          outcome(d.api.primary, d.mcp.primary),
          outcome(d.api.reviewed, d.mcp.reviewed),
          d.api.requests + " / " + d.mcp.requests,
          d.api.input + " / " + d.mcp.input,
          dollars(d.api.charge) + " / " + dollars(d.mcp.charge),
        ].join(" | ") +
        " |",
    ),
    "",
    "Total input includes repeated context. It is a billing measure. The context limit applies to a single request. Dollar figures include " +
      s.estimated +
      " service requests charged at a reference estimate. The gateway blocked " +
      s.blocked +
      " requests.",
    "",
    "## Review of every miss",
    "",
  ];
  const misses = rows.flatMap((d) =>
    (["api", "mcp"] as const).filter((c) => !d[c].primary).map((c) => ({ d, c, a: d[c] })),
  );
  if (!misses.length)
    lines.push(
      "Every attempt passed the preset checks. More difficult tasks are needed to distinguish completion rates for this service.",
      "",
    );
  for (const { d, c, a } of misses) {
    lines.push(
      "### " + label(d) + " · " + c.toUpperCase(),
      "",
      "Alternate result **" +
        status(a.reviewed) +
        "**. Submitted decision " +
        JSON.stringify(a.decision) +
        ", expected " +
        JSON.stringify(a.expected) +
        ". " +
        (d.task === "node22" || d.task === "node24"
          ? a.policy
            ? "The domain-restricted search policy was satisfied."
            : "The domain-restricted search requirement failed."
          : ""),
      "",
    );
    for (const f of a.claims.filter((f) => !f.primary)) {
      lines.push(
        "- **" +
          f.key +
          "** returned " +
          JSON.stringify(f.value) +
          (f.value === f.expected ? ", the correct value" : ", expected " + JSON.stringify(f.expected)) +
          ". The original checker reported “" +
          f.reason +
          "”. " +
          (f.httpSource || f.missingLocale || f.querySource
            ? (f.httpSource
                ? "The cited record used HTTP. Both checks require HTTPS."
                : f.querySource
                  ? "The cited archive URL included a query string that neither check accepts."
                  : "The Node.js URL omitted the required /en/ path segment.") +
              " See the [required page](" +
              f.authority +
              "). " +
              (f.text ? "The record contained “" + f.text.split(/\s+/).join(" ") + "”. " : "")
            : !f.url
              ? "The reference did not identify an eligible source. "
              : f.text.startsWith("Summary table A.")
                ? "The [cited table](" +
                  f.url +
                  ") identifies December 2025 in the column header and 4.4 in the unemployment-rate row. "
                : f.text
                  ? "The [cited passage](" +
                    f.url +
                    ") contained “" +
                    f.text.split(/\s+/).join(" ") +
                    "”. "
                  : "No accepted excerpt was attached. ") +
          (f.reviewed
            ? "The alternate rule accepts this citation."
            : "It also missed under the alternate rule."),
      );
    }
    lines.push(
      "",
      "[Check the recorded batch](../../evidence/" +
        archiveDir(d.batch) +
        "/" +
        d.batch +
        ".json) under " +
        a.session +
        ".",
      "",
    );
  }
  const largest = [...rows].sort(
    (a, b) => Math.abs(b.api.input - b.mcp.input) - Math.abs(a.api.input - a.mcp.input),
  )[0];
  const workload = (name: string, a: Assignment) =>
    "| " +
    [
      name,
      a.searches,
      a.requests - a.searches,
      a.displayed.toLocaleString("en-US"),
      a.input.toLocaleString("en-US"),
      a.peak.toLocaleString("en-US"),
      dollars(a.charge),
    ].join(" | ") +
    " |";
  lines.push(
    "## Largest difference in input volume",
    "",
    "The largest absolute difference in billed input occurred on **" +
      label(largest) +
      "**. The two agents selected their own requests. The full message totals below include computation results and the host’s reference IDs.",
    "",
    "| Path | Searches | Reads | Tool output bytes | Total input tokens | Peak input tokens | Cost |",
    "|---|---:|---:|---:|---:|---:|---:|",
    workload("API", largest.api),
    workload("MCP", largest.mcp),
    "",
    "Holding the MCP session’s retrievals fixed, the direct host would send " +
      largest.mcp.comparison!.directBytes.toLocaleString("en-US") +
      " bytes of tool results and the MCP host sent " +
      largest.mcp.comparison!.mcpBytes.toLocaleString("en-US") +
      ". The remaining workflow differences include the selected operations, tool definitions and repeated context.",
    "",
    "## What to inspect next",
    "",
    nextChecks[p],
    "",
  );
  return lines.map((s) => s.trimEnd()).join("\n");
}

export function files(batches: Archive[]) {
  const rows = pairs(batches);
  checkCore(rows);
  const s = summary(rows),
    t = summary(rows, "reviewed");
  const starter = rows.filter((d) => d.cohort === "core");
  const frozen = batches.filter((a) => a.manifest.design.mode === "frozen");
  const frozenCost = frozen.reduce((s, b) => s + b.complete.charge, 0);
  const body = [
    "# Web search through MCP · Terra pilot",
    "",
    "[Open the offline report](index.html) · [Download the rows](runs.csv) · [Reproduce](../../docs/terra.md) · [Schedule](../../docs/terra-plan.md)",
    "",
    "What changes when the same agent uses a pinned MCP server instead of a direct client for that service? Across " +
      s.n +
      " matched jobs, the API passed **" +
      s.api +
      "/" +
      s.n +
      "** and MCP passed **" +
      s.mcp +
      "/" +
      s.n +
      "**. The observed difference was **" +
      (s.difference * 100).toFixed(1) +
      " percentage points** (MCP minus API). A second grading rule gives " +
      t.api +
      "/" +
      s.n +
      " and " +
      t.mcp +
      "/" +
      s.n +
      " respectively. A few repeated tasks cannot establish a general advantage.",
    "",
    "## What the agent delivered",
    "",
    table([
      ["Core", starter],
      ["Extension", rows.filter((x) => x.cohort === "extension")],
      ["Reversed order", rows.filter((x) => x.cohort === "reversed")],
      ["All live", rows],
    ]),
    "",
    "The core covers SQLite release dates and a domain-restricted Node.js search. The extension adds a Python installer decision and an explicit gap in a BLS time series. Reversed assignments reuse the same tasks with fresh sessions. Trials sharing sources and prompts are correlated.",
    "",
    "## Each service against its own API",
    "",
    table(
      providers.map((p) => [
        "[" + services[p] + "](" + p + ".md)",
        rows.filter((d) => d.provider === p),
      ]),
    ),
    "",
    "A pass needs both valid submissions, all three correct values with timely citations, a correct decision and any required search policy. " +
      s.correct +
      " of " +
      s.n * 2 +
      " attempts returned the right values and decision before checking citations and policy. The difference between the two scoring rules is observable on the same recorded answers.",
    "",
    "## Did the evidence survive?",
    "",
    "Hold the service responses to the MCP calls fixed. Across " +
      s.calls +
      " successful calls, those responses contained " +
      s.upstream +
      " of " +
      s.n * 3 +
      " required facts by the submission deadline. Rendering these exact responses through the direct host exposed " +
      s.directFacts +
      " facts. The MCP path exposed " +
      s.mcpFacts +
      ". This separate check uses the expanded evidence rule. It measures evidence availability for those requests, independent of which citation the agent chose.",
    "",
    "## Resources",
    "",
    "The live pilot cost " +
      dollars(s.cost) +
      " at the stated rates, including " +
      s.estimated +
      " service requests with estimated charges. The first eight live pairs cost " +
      dollars(summary(starter).cost) +
      ". Frozen controls cost another " +
      dollars(frozenCost) +
      " and are excluded from every live table. No account invoice was checked.",
    "",
    "The runner allowed " +
      s.requests +
      " service requests and blocked " +
      s.blocked +
      ". It delivered " +
      s.large +
      " tool messages larger than the former 12 KiB threshold. The largest input to any one generation was " +
      s.peak.toLocaleString("en-US") +
      " tokens. An input total summed across turns is not a context-window measurement.",
    "",
    "## What can be concluded?",
    "",
    "The first round revealed alternate evidence forms. We froze the expanded checks before reversing order. See the [review log](../../docs/terra-review.md) for the exact changes and the intermediate scores.",
    "",
    "The paired outcomes describe these clients, model settings, tasks and observed service replies. A difference can arise from tool choice, varying retrieval, formatting, citation selection or checking. Only the same-response check holds the retrieved data fixed. Use the individual case records to investigate disagreements before attributing a failure to an MCP server.",
    "",
    "Historical GPT-5.4 mini experiments used different host and grading rules. Their results remain archived for development and are excluded here.",
    "",
  ].join("\n");
  return {
    "index.html": standalone(rows, frozenCost),
    "README.md": body,
    "runs.csv": csv(rows),
    ...Object.fromEntries(
      providers.map((p) => [
        p + ".md",
        fieldReport(
          p,
          rows.filter((d) => d.provider === p),
        ),
      ]),
    ),
  };
}

export function standalone(
  rows: Pair[],
  frozenCost: number,
  tasks?: string[],
  menu?: Record<string, string>,
) {
  const data = {
    rows,
    services,
    taskNames,
    prompts: Object.fromEntries(rows.map((d) => [d.task, goals(d.task)])),
    frozenCost,
    tasks,
    menu,
  };
  return readFileSync(new URL("./report.html", import.meta.url), "utf8").replace("<!--EVIDENCE-->", () =>
    JSON.stringify(data)
      .replaceAll("<", "\\u003c")
      .replaceAll(">", "\\u003e")
      .replaceAll("&", "\\u0026"),
  );
}

if (import.meta.main) {
  const [mode, input, output = "reports/terra"] = process.argv.slice(2);
  ensure(mode === "write" || !mode, "Use write or omit arguments to verify the report");
  const generated = files(openArchives(input));
  if (mode) mkdirSync(output, { recursive: true });
  for (const [name, body] of Object.entries(generated)) {
    const path = join(output, name);
    if (mode) writeFileSync(path, body);
    else ensure(body === readFileSync(path, "utf8"), "Stale report " + name);
  }
  console.log(mode ? "Wrote" : "Verified", Object.keys(generated).length, "Terra report files.");
}
