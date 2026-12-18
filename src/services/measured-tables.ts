import { pairs } from "./metrics.ts";
import type { Trial } from "./measured.ts";

const total = (g: Trial[], k: keyof Trial) => g.reduce((s, x) => s + Number(x[k]), 0);
const dollars = (n: number) => "$" + n.toFixed(4);
const paths = ["api", "mcp"] as const;
export function contrasts(trials: Trial[]) {
  const groups = Map.groupBy(trials, (t) => t.cohort + "/" + t.provider);
  return [...groups.values()].map((g) => {
    const { provider, cohort } = g[0];
    const matched = pairs(g);
    const family = [...new Set(g.map((x) => x.family))].sort();
    const omitted = family.flatMap((f) => {
      const keep = matched.filter((p) => p.api.family !== f);
      if (!keep.length) return [];
      const api = keep.reduce((s, p) => s + p.api.strict, 0),
        mcp = keep.reduce((s, p) => s + p.mcp.strict, 0);
      return [{ family: f, remaining: keep.length, api, mcp, delta: ((mcp - api) * 100) / keep.length }];
    });
    const byPath = paths.map((channel) => {
      const r = g.filter((t) => t.channel === channel);
      const tasks = Map.groupBy(r, (x) => x.task);
      return {
        channel,
        passes: total(r, "strict"),
        legacy: total(r, "legacy"),
        countOnly: total(r, "countOnly"),
        literalOnly: total(r, "literalOnly"),
        tasks: tasks.size,
        variable: [...tasks.values()].filter((a) => new Set(a.map((x) => x.strict)).size > 1).length,
      };
    });
    return { provider, cohort, matched, omitted, byPath, trials: g };
  });
}
export function measuredTables(trials: Trial[]) {
  const out = [
    "# Measured admission by service and workload",
    "",
    "Each pair uses the same provider, task and model snapshot. A pass requires two timely, supported submissions, the correct decision and the requested procedure. All counts include valid failures. The separate pilot never contributes to the primary comparison.",
    "",
  ];
  const line = (cells: (string | number)[]) => out.push("| " + cells.join(" | ") + " |");
  const add = (...lines: string[]) => out.push(...lines);
  for (const [cohort, name] of [
    ["fresh", "Fresh questions"],
    ["measured-control", "Original Firecrawl questions"],
    ["measured-pilot", "Excluded pilot"],
  ]) {
    const sections = contrasts(trials.filter((t) => t.cohort === cohort)).sort((a, b) =>
      a.provider.localeCompare(b.provider),
    );
    if (!sections.length) continue;
    add(
      "## " + name,
      "",
      "| Provider | Pairs | Both | API only | MCP only | Neither | API passes | MCP passes | MCP minus API (pp) |",
      "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    );
    for (const s of sections) {
      const [a, b] = s.byPath;
      line([
        s.provider,
        s.matched.length,
        ...["both", "api", "mcp", "neither"].map((k) => s.matched.filter((p) => p.cell === k).length),
        a.passes,
        b.passes,
        (((b.passes - a.passes) * 100) / s.matched.length).toFixed(1),
      ]);
    }
    add(
      "",
      "### Apply the four rule combinations to the same histories",
      "",
      "The old gate would have stopped at the first threatened request. Count only keeps the old citation rule. Literal only keeps the old gate. Both is the actual live outcome. A job can need both corrections.",
      "",
      "| Provider | Path | Jobs | Old rules | Count only | Literal only | Both | Extra supported claims on live answers | Tasks with differing repeat results |",
      "|---|---|---:|---:|---:|---:|---:|---:|---:|",
    );
    for (const s of sections)
      for (const p of s.byPath) {
        line([
          s.provider,
          p.channel,
          s.matched.length,
          p.legacy,
          p.countOnly,
          p.literalOnly,
          p.passes,
          total(
            s.trials.filter((t) => t.channel === p.channel),
            "additionalSupported",
          ),
          p.tasks === s.matched.length ? "—" : p.variable + "/" + p.tasks,
        ]);
      }
    const byPath = sections.flatMap((s) =>
      paths.map((channel) => s.trials.filter((t) => t.channel === channel)),
    );
    add(
      "",
      "### Where support was lost",
      "",
      "A field must appear in one eligible source. Prepared refers to a host display. Received requires that a later model request actually included it. Supported requires the submitted value and citation to pass. Each job has three required fields.",
      "",
      "| Provider | Path | Required | Returned | In server text | Prepared | Received | Supported | All fields supported but wrong decision |",
      "|---|---|---:|---:|---:|---:|---:|---:|---:|",
    );
    for (const g of byPath)
      line([
        g[0].provider,
        g[0].channel,
        total(g, "required"),
        total(g, "acquired"),
        g[0].channel === "mcp" ? total(g, "conveyed") : "—",
        total(g, "prepared"),
        total(g, "visible"),
        total(g, "supported"),
        total(g, "groundedDecisionError"),
      ]);
    add(
      "",
      "### Decision and format diagnostics",
      "",
      "Keys only counts failures due solely to extra or missing top-level keys. Derivation replaces an existing decision string using the submitted values and a task-specific formula. It does not supply missing facts, relax the schema, repair citations or change the live scores. Gains and losses include all changes to strict completion under this diagnostic.",
      "",
      "| Provider | Path | Three supported fields | Keys only | Decision recomputed, passes gained | Passes lost |",
      "|---|---|---:|---:|---:|---:|",
    );
    for (const g of byPath)
      line([
        g[0].provider,
        g[0].channel,
        total(g, "allSupported"),
        total(g, "formatOnly"),
        total(g, "derivationGain"),
        total(g, "derivationLoss"),
      ]);
    add(
      "",
      "### Admission and resources",
      "",
      "Threatened jobs would have stopped under the old host. Counts and executed requests are per turn. Input stops are jobs that ran out of measured input. Workload covers the agent and underlying requests, including unpriced service reservations. Count holds are separate conservative allowances. Neither column includes interruption overhead.",
      "",
      "| Provider | Path | Threatened jobs | Counts | Executed | Input stops | Input tokens | Upstream requests | Workload | Count holds |",
      "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    );
    for (const g of byPath)
      line([
        g[0].provider,
        g[0].channel,
        total(g, "threatened"),
        total(g, "counts"),
        total(g, "allowed"),
        total(g, "inputStop"),
        total(g, "input"),
        total(g, "requests"),
        dollars(total(g, "workloadUSD")),
        dollars(total(g, "countHoldUSD")),
      ]);
    add(
      "",
      "### Work after the earlier stopping point",
      "",
      "This counts all subsequent generations and their upstream requests on the same histories. It excludes earlier calls, count allowances and interruptions. A gained pass here keeps literal copying enabled in both comparisons.",
      "",
      "| Provider | Path | Jobs continued | Further generations | Further requests | Further workload | Passes gained |",
      "|---|---|---:|---:|---:|---:|---:|",
    );
    for (const g of byPath)
      line([
        g[0].provider,
        g[0].channel,
        g.filter((t) => t.allowed > 0).length,
        total(g, "continuedTurns"),
        total(g, "continuedRequests"),
        dollars(total(g, "continuedWorkUSD")),
        total(g, "gainedByAdmission"),
      ]);
    if (sections.some((s) => s.trials.some((t) => t.interruptions))) {
      add(
        "",
        "### Interruptions",
        "",
        "The comparison above retains every scheduled pair. Here we omit both paths whenever either path needed a resume, including a restored first turn. These counts are a sensitivity check.",
        "",
        "| Provider | Pairs omitted | Pairs left | API passes | MCP passes |",
        "|---|---:|---:|---:|---:|",
      );
      for (const s of sections) {
        const interrupted = new Set(
          s.trials.filter((t) => t.interruptions).map((t) => t.label + "/" + t.task),
        );
        if (!interrupted.size) continue;
        const keep = s.trials.filter((t) => !interrupted.has(t.label + "/" + t.task));
        line([
          s.provider,
          interrupted.size,
          keep.length / 2,
          ...paths.map((p) =>
            total(
              keep.filter((t) => t.channel === p),
              "strict",
            ),
          ),
        ]);
      }
    }
    add(
      "",
      "### Task results",
      "",
      "| Provider | Task | Pairs | API passes | MCP passes | API input stops | MCP input stops |",
      "|---|---|---:|---:|---:|---:|---:|",
    );
    for (const s of sections)
      for (const [name, g] of [...Map.groupBy(s.trials, (x) => x.task)].sort(([a], [b]) =>
        a.localeCompare(b),
      )) {
        const groups = paths.map((path) => g.filter((x) => x.channel === path));
        line([
          s.provider,
          name,
          g.length / 2,
          ...groups.map((p) => total(p, "strict")),
          ...groups.map((p) => total(p, "inputStop")),
        ]);
      }
    if (cohort !== "measured-pilot") {
      add(
        "",
        "### Leave one family out",
        "",
        "Each row omits all attempts from one authority. The differences describe sensitivity to task choice.",
        "",
        "| Provider | Omitted family | Pairs left | API passes | MCP passes | MCP minus API (pp) |",
        "|---|---|---:|---:|---:|---:|",
      );
      for (const s of sections)
        for (const v of s.omitted)
          line([s.provider, v.family, v.remaining, v.api, v.mcp, v.delta.toFixed(1)]);
    }
    add("");
  }
  return out.join("\n").trimEnd() + "\n";
}
