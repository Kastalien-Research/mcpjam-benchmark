import { ensure } from "../core.ts";
import type { Batch } from "../passages/batch.ts";
import { data } from "../passages/metrics.ts";
import type { Result } from "../passages/record.ts";
import { paired, study } from "./study.ts";
import { credit } from "./meter.ts";
import { providers } from "./providers.ts";

import { delivered } from "../passages/delivery.ts";
import { requiresSearch } from "../passages/tasks.ts";

export function observations(rows: Result[], batches: Batch[]) {
  return data(rows, batches).map((m, i) => {
    const { job, entry: e } = rows[i];
    const seen = delivered(e).received;
    ensure(
      m.acquired >= m.conveyed && m.conveyed >= m.visible && m.visible >= seen && seen >= m.supported,
      "Inconsistent evidence path",
    );
    const { provider } = paired(job);
    const live = e.pages.filter((x) => x.basis !== "blocked");
    const settled = live.filter((x) => x.basis !== "reserved").reduce((s, x) => s + x.cost, 0);
    const searches = live.filter((x) => x.info!.operation === "search");
    const actions = e.turns.flatMap((t) => t.actions);
    const opening =
      e.spans
        .filter((_, i) => !actions[i].skip)
        .slice(0, e.packet.stages[0].end)
        .at(-1)?.exchanges[1] ?? 0;
    const domainPass = requiresSearch(m.task)
      ? +(study(paired(job)).check(e.pages, opening).length === 0)
      : "";
    ensure(!m.strict || domainPass !== 0, "Pass with missing search constraint");
    // Only these two historical pairs encountered local policy bugs. Selection
    // is immutable with respect to scores, including future reruns by users.
    const revision = batches.find((b) => b.manifest.design.label === m.label)?.manifest.revision;
    const affected =
      provider === "firecrawl" &&
      m.task === "runtime" &&
      ((m.label === "sv-releases-r1" && revision === "d4d151ee0f217e9f3c9a4efe8391175c472406e8") ||
        (m.label === "sv-filter-r1" && revision === "11c024bf2a0b115ed365803924f006f110ce4334"));
    const cohort = m.suite.startsWith("fresh-")
      ? "fresh"
      : affected
        ? "affected"
        : ["releases", "audits", "filter"].includes(m.suite)
          ? "main"
          : m.suite;
    return {
      cohort,
      label: m.label,
      trial: m.trial,
      suite: m.suite,
      round: m.round,
      seed: m.seed,
      model: m.model,
      provider,
      task: m.task,
      family: m.family,
      channel: m.channel,
      strict: m.strict,
      semantic: m.semantic,
      twoSubmissions: m.twoSubmissions,
      unsupportedResult: m.unsupportedResult,
      decision: m.decision,
      allFacts: m.allFacts,
      allSupported: m.allSupported,
      groundedDecisionError: m.groundedDecisionError,
      allVisible: +(seen === m.required),
      required: m.required,
      correct: m.correct,
      acquired: m.acquired,
      conveyed: m.conveyed,
      prepared: m.visible,
      preparedOnly: m.visible - seen,
      visible: seen,
      supported: m.supported,
      correctUnsupported: m.correctUnsupported,
      absent: m.absent,
      serverLoss: m.acquired - m.conveyed,
      displayLoss: m.conveyed - m.visible,
      shownUnsupported: seen - m.supported,
      wrongKeys: m.wrongKeys,
      tooLong: m.tooLong,
      wrongAuthority: m.wrongAuthority,
      wrongPassage: m.wrongPassage,
      unverified: m.unverified,
      missing: m.missing,
      rosterMissing: m.rosterMissing,
      rosterExtra: m.rosterExtra,
      statedUnknown: m.statedUnknown,
      assertedOctober: m.assertedOctober,
      knownUnknown: m.knownUnknown,
      domainPass,
      restrictedSearches: searches.filter((x) => x.info!.domainRestricted).length,
      outsideResults: searches.reduce((n, x) => n + x.info!.outsideDomain, 0),
      issues: m.issues,
      status: m.status,
      inputStop: m.inputStop,
      admissionOver: m.admissionOver,
      calls: m.calls,
      actions: m.actions,
      toolErrors: m.toolErrors,
      requests: live.length,
      searches: searches.length,
      reads: live.length - searches.length,
      blocked: m.blocked,
      estimated: m.estimated,
      rejectedRequests: m.rejectedRequests,
      input: m.input,
      cached: m.cached,
      output: m.output,
      serviceBytes: live.reduce((n, x) => n + x.info!.bytes, 0),
      displayBytes: m.displayBytes,
      truncations: m.truncations,
      ms: m.ms,
      startupMs: m.startupMs,
      credits: provider === "tavily" || provider === "firecrawl" ? settled / credit[provider] : "",
      inferenceUSD: m.inferenceUSD,
      retrievalUSD: m.exaUSD,
      reservedUSD: m.reservedUSD,
      settledUSD: m.settledUSD,
      totalUSD: m.totalUSD,
      uncachedUSD: m.uncachedUSD,
    };
  });
}
export type Observation = ReturnType<typeof observations>[number];
type Numeric = {
  [K in keyof Observation]: Observation[K] extends number ? K : never;
}[keyof Observation];
export const sum = (rows: Observation[], k: Numeric) => rows.reduce((a, b) => a + b[k], 0);
export function pairs(rows: Observation[]) {
  const groups = Map.groupBy(rows, (r) => [r.label, r.provider, r.task].join("/"));
  return [...groups.values()].map((g) => {
    const api = g.find((r) => r.channel === "api"),
      mcp = g.find((r) => r.channel === "mcp");
    ensure(
      g.length === 2 &&
        api &&
        mcp &&
        api.model === mcp.model &&
        api.round === mcp.round &&
        api.seed === mcp.seed &&
        api.cohort === mcp.cohort,
      "Incomplete or duplicated matched pair",
    );
    return {
      api,
      mcp,
      cell: api.strict ? (mcp.strict ? "both" : "api") : mcp.strict ? "mcp" : "neither",
    };
  });
}
export function disagreements(g: Observation[]) {
  let disagree = 0,
    n = 0;
  for (const v of Map.groupBy(g, (r) => r.task).values()) {
    for (const [i, a] of v.entries())
      for (const b of v.slice(i + 1)) {
        n++;
        if (a.strict !== b.strict) disagree++;
      }
  }
  return n ? disagree + "/" + n : "—";
}
const usd = (x: number) => "$" + x.toFixed(4);
export function tables(obs: Observation[]) {
  const out = [
    "# Four search services, paired results",
    "",
    "The API and MCP columns compare independent attempts with the same provider. Costs include failed attempts and unresolved request reservations at the study rates. Each task contributes a pair per round. Repeats of one task are correlated.",
    "",
  ];
  for (const [id, title] of [
    ["main", "Main comparison"],
    ["pilot", "Development pilot"],
    ["check", "Separate reproduction"],
    ["affected", "Pairs with local admission defects, excluded"],
  ]) {
    const rows = obs.filter((x) => x.cohort === id);
    if (!rows.length) continue;
    out.push(
      "## " + title,
      "",
      "| Service | Pairs | Both | API only | MCP only | Neither | API passes | MCP passes | API cost | MCP cost |",
      "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    );
    const groups = providers.map((p) => rows.filter((r) => r.provider === p)).filter((g) => g.length);
    for (const g of groups) {
      const ps = pairs(g),
        a = ps.map((r) => r.api),
        m = ps.map((r) => r.mcp);
      const cells = ["both", "api", "mcp", "neither"].map((k) => ps.filter((r) => r.cell === k).length);
      out.push(
        "| " +
          [
            g[0].provider,
            ps.length,
            ...cells,
            sum(a, "strict"),
            sum(m, "strict"),
            usd(sum(a, "totalUSD")),
            usd(sum(m, "totalUSD")),
          ].join(" | ") +
          " |",
      );
    }
    out.push(
      "",
      "### Passage availability and supported claims",
      "",
      "The unit here is a required field by its submission deadline. Service counts include only a matching official URL and target text in a single returned document. The server column checks the text reply before clipping. Prepared counts reflect the host display. Model counts require that a subsequent model call actually received that display. A final tool result may have been ready when the next call exceeded the budget. The submitted claim still needs to identify its own support.",
      "",
      "| Service | Path | Required | Service | Server | Prepared | Model | Supported | Correct value without support |",
      "|---|---|---:|---:|---:|---:|---:|---:|---:|",
    );
    const paths = groups.flatMap((g) => ["api", "mcp"].map((c) => g.filter((r) => r.channel === c)));
    for (const g of paths)
      out.push(
        "| " +
          [
            g[0].provider,
            g[0].channel,
            sum(g, "required"),
            sum(g, "acquired"),
            g[0].channel === "mcp" ? sum(g, "conveyed") : "—",
            sum(g, "prepared"),
            sum(g, "visible"),
            sum(g, "supported"),
            sum(g, "correctUnsupported"),
          ].join(" | ") +
          " |",
      );
    out.push(
      "",
      "### Research outcomes",
      "",
      "Correct requires all values and the derived decision. Evidence gaps count correct answers with at least one missing or ineligible citation under the requested rules. Decision errors have all three claims supported and a wrong or missing conclusion. The last column counts jobs that passed every requirement including structure and search restrictions.",
      "",
      "| Service | Path | Jobs | Both submissions | Correct | Evidence gaps among correct | All claims supported | Decision errors with support | Strict passes |",
      "|---|---|---:|---:|---:|---:|---:|---:|---:|",
    );
    for (const g of paths) {
      out.push(
        "| " +
          [
            g[0].provider,
            g[0].channel,
            g.length,
            sum(g, "twoSubmissions"),
            sum(g, "semantic"),
            sum(g, "unsupportedResult"),
            sum(g, "allSupported"),
            sum(g, "groundedDecisionError"),
            sum(g, "strict"),
          ].join(" | ") +
          " |",
      );
    }
    out.push(
      "",
      "### Full workload by path",
      "",
      "Input stops reflect the runner's conservative admission rule. Time sums agent loops, excluding startup. Repeat splits count disagreeing pairs of repeats of the same task. A credit belongs to its own provider. Dollar amounts are reference estimates.",
      "",
      "| Service | Path | Jobs | Searches | Reads | Input | Cached | Output | Input stops | Clipped actions | Seconds | Credits | Model | Retrieval | Repeat splits |",
      "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    );
    for (const g of paths)
      out.push(
        "| " +
          [
            g[0].provider,
            g[0].channel,
            g.length,
            sum(g, "searches"),
            sum(g, "reads"),
            sum(g, "input"),
            sum(g, "cached"),
            sum(g, "output"),
            sum(g, "inputStop"),
            sum(g, "truncations"),
            (sum(g, "ms") / 1000).toFixed(1),
            g[0].credits === "" ? "—" : g.reduce((s, r) => s + Number(r.credits), 0),
            usd(sum(g, "inferenceUSD")),
            usd(sum(g, "retrievalUSD")),
            disagreements(g),
          ].join(" | ") +
          " |",
      );
    out.push(
      "",
      "### Tasks and rounds",
      "",
      "Each cell gives strict passes over attempts. Filter success requires a successful domain-restricted opening search and the requested restriction on every upstream search in that job.",
      "",
      "| Service | Task | API | MCP | API filter | MCP filter | Both | API only | MCP only | Neither |",
      "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    );
    for (const g of groups)
      for (const task of [...new Set(g.map((r) => r.task))].sort()) {
        const ps = pairs(g.filter((r) => r.task === task)),
          a = ps.map((r) => r.api),
          m = ps.map((r) => r.mcp);
        const filter = (g: Observation[]) =>
          task === "runtime" ? g.filter((r) => r.domainPass === 1).length + "/" + g.length : "—";
        out.push(
          "| " +
            [
              g[0].provider,
              task,
              sum(a, "strict") + "/" + ps.length,
              sum(m, "strict") + "/" + ps.length,
              filter(a),
              filter(m),
              ...["both", "api", "mcp", "neither"].map((k) => ps.filter((r) => r.cell === k).length),
            ].join(" | ") +
            " |",
        );
      }
    out.push("");
  }
  return out.join("\n");
}
