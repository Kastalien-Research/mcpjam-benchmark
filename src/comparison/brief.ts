import { config, type Provider } from "../services/providers.ts";
import { services, taskNames } from "../terra/results.ts";
import { economics, recoveryValue, queueValue, sum, type Results } from "./results.ts";

type Row = Results["providerRows"][number];
const usd = (nano: number, places = 5) => "$" + (nano / 1e9).toFixed(places);
const signed = (nano: number) => (nano < 0 ? "−" : "+") + usd(Math.abs(nano));
const integer = (x: number) => x.toLocaleString("en-US");
const fraction = (a: number, b: number) => a + "/" + b;
const arms = { api: "Direct rendering", mcp: "Native MCP", reopen: "MCP + original" };
export const names = {
  exa: "Exa basic",
  advanced: "Exa advanced",
  firecrawl: "Firecrawl",
  tavily: "Tavily",
  perplexity: "Perplexity",
};
export const advice = {
  exa: {
    headline: "Tool selection changes what can be audited.",
    finding:
      "The basic search kept every result URL but no service request IDs. Advanced search kept both. Only the advanced schema exposed the tested domain and publication window together. Both tools are available in this installation.",
    cost: "Terra used fewer searches through MCP in both orders. The direct path reused three earlier inventory witnesses. The MCP path had two ready but cited later passages for all six checks.",
    change:
      "Explain when to choose advanced search in the basic tool description. Expose the request ID in a small structured field on both paths.",
    test: "Give the agent a dated domain search followed by a support escalation. Randomize the tool descriptions. Track advanced-tool selection, evidence coverage and traceable IDs.",
  },
  firecrawl: {
    headline: "All search IDs survived, including empty replies.",
    finding:
      "Search preserved all eight IDs and all 30 URLs. Four searches returned no hits. Empty replies still carried a way to trace the request. The tested domain and custom date range both reached the service.",
    cost: "Both interfaces used one search and three reads per attempt. Each reused all three inventory passages in each order. The agent received more input through MCP both times. In round two, the service component also increased from $0.015 to $0.025 despite the same request count.",
    change:
      "Keep the ID on empty results. Test a shorter tool menu. It added 2,261 opening tokens in every pair, while the host removed duplicate content from replies.",
    test: "Keep the operation set and backend fixed. Compare full and compact tool descriptions. Check argument validity, tool selection, cited decisions, input tokens, cache charges and turns.",
  },
  tavily: {
    headline: "Missing scores blocked review.",
    finding:
      "Every URL survived. The package omitted all 66 numeric scores and all 19 search request IDs. The domain and absolute date controls were forwarded. A reviewer could count the hits yet could not apply a threshold to the original scores.",
    cost: "The MCP agent made four extra requests after the inventory handoff in round one and one in round two. The direct agent made none. The second round reversed the cost difference. These live traces cannot establish that score loss caused those requests.",
    change:
      "Return each score beside its result and the service ID once per observation. If returning all fields is expensive, support reading the original by an authorized receipt with a documented lifetime.",
    test: "Repeat the seven handoffs with only scores added back. Include two legitimate empty queues, verify the score-to-URL association and compare the input cost with reopening the full response.",
  },
  perplexity: {
    headline: "A support request needs a service identifier.",
    finding:
      "Every result URL survived. The native reply omitted the search ID on all 17 captured calls. The tested search tool forwarded a domain filter but exposed neither absolute date boundary. A relative recency selection cannot express every historic interval.",
    cost: "Both paths had all six later citations ready and reused them. The path with lower cost switched between the two runs. Both the number of reads and the volume of input varied.",
    change:
      "Expose the service request ID alongside results. Offer explicit start and end dates when supported, with their accepted formats and boundary semantics.",
    test: "Run a support escalation and a historical query with a required domain. Check the exact outgoing filter values separately from the dates on the pages returned.",
  },
};
function delta(r: Results, p: Provider, n: number) {
  return r.paired.find((x) => x.p === p && x.round === n)!.delta;
}
function fields(r: Results, p?: Provider) {
  return `| Search route | Domain | Date range | IDs delivered | URLs delivered | ID task, direct | ID task, MCP | With original |
|---|---|---|---:|---:|---:|---:|---:|
${r.controls
  .filter((x) => !p || x.p === p)
  .map((x) => {
    const rec = r.observed.find(
      (o) => o.p === x.p && (x.p !== "exa" || o.tool.includes("advanced") === (x.mode === "advanced")),
    )!;
    const byArm = r.arms.map((a) => {
      const rows = r.audits.filter((m) => m.mode === x.mode && m.arm === a.arm);
      return fraction(rows.filter((x) => x.searchID.pass).length, rows.length);
    });
    return (
      "| " +
      [
        names[x.mode],
        x.domain ? "sent" : "absent",
        x.dates ? "sent" : "absent",
        fraction(rec.ids[3], rec.calls),
        fraction(rec.urls[3], rec.hits),
        ...byArm,
      ].join(" | ") +
      " |"
    );
  })
  .join("\n")}`;
}
function queueTable(r: Results) {
  return `| Handoff | Correct count and receipt | Exact supported queue | Abstentions | Unsupported guesses | Original opened | Inference |
|---|---:|---:|---:|---:|---:|---:|
${r.arms.map((a) => "| " + [arms[a.arm], fraction(a.counts, a.lists), fraction(a.complete, a.lists), a.abstentions, a.unsupported, a.opens, usd(a.queueCost, 6)].join(" | ") + " |").join("\n")}`;
}
function queueResults(r: Results) {
  const z = queueValue(r, 0);
  const n = sum(r.scores, (x) => x.length),
    selected = sum(
      r.queue.filter((x) => x.arm === "api"),
      (x) => x.expected.length,
    );
  return `A reviewer needs the original positions of all results scoring at least **${r.threshold}**. A fresh search could change the list. We selected every multi-hit Tavily response from the pilot, then gave Terra each of three views in a fresh session. Only the third let it request the original JSON by receipt.

${queueTable(r)}

The seven lists contained ${n} result occurrences, of which ${selected} qualified. Two lists correctly yielded an empty queue. The native agent returned **unknown** even on those two. Its abstentions followed the instructions and left the work unfinished. Across all ${r.triage.all} searches, ${r.triage.selected} of ${r.triage.hits} occurrences qualified, covering ${r.triage.eligible} of ${r.triage.unique} distinct URLs. The score sets a hypothetical business rule. It does not measure truth.

Opening the original cost **$${z.premium.toFixed(6)} more in model usage** than native MCP over seven handoffs. That buys back one supported decision per $${z.breakEven.toFixed(6)} in extra inference, before storage and access costs. The direct rendering already had the scores. The experimental tool restores the whole original, so this test does not isolate the cost of adding only scores.

The missing scores were known before we designed this task. The [extension plan](../../docs/queue-plan.md) fixed selection and grading before these 21 sessions. Repeated lists and related searches remain in the denominator. This establishes a failure mode for work requiring those values. Customer prevalence is unknown. [Inspect the handoffs](queue.csv) · [Check the recorded scores](../../evidence/comparison/fields.json)

### A check that requires no model

In a separate local two-result fixture we changed only the first score from 0.8010035 to 0.7810035. The other score stayed at 0.77218723. At 0.79 the required queue switched from the first result to no results. **The serialized tool result and the complete MCP view were identical in both cases.** The direct rendering changed. Even an ideal reader could not distinguish these two cases from the MCP view alone. Changing the first URL instead changed both views, and replaying the original restored both exactly. [Inspect the raw pair and replies](../../evidence/comparison/contrasts.json) · [Run the comparison locally](../../docs/comparison.md#change-one-value)`;
}

export function servicePage(r: Results, row: Row) {
  const { p, api, mcp, primary, expanded, historical: h, overhead: o } = row,
    note = advice[p];
  const cfg = config[p];
  const trials = r.live.filter((x) => x.provider === p);
  const audits = r.audits.filter((x) => x.p === p);
  const outcomes = r.paired.filter((x) => x.p === p);
  const list = (pred: (x: (typeof outcomes)[number]) => boolean) => outcomes.filter(pred).length;
  const value = economics(r, 0, p);
  return `# ${services[p]} · Search through MCP

[Comparison](README.md) · [Interactive report](index.html) · [Experiment design](../../docs/comparison.md) · [Trial records](inventory.csv)

**${note.headline}** ${note.finding}

Tested on 18 December 2026 with GPT-6.1 Terra and ${cfg.packageName} ${cfg.version}. The agent had a persistent code workspace and access to this service only. Results apply to the installed package, its enabled tools and this host.

## What survives the interface?

${fields(r, p)}

“Sent” records exact values in an outgoing request against a local backend. “Absent” records controls unavailable in the tested tool schema. All corresponding direct requests forwarded these values. No live filtering guarantee follows from this test.

The ID and URL delivery columns use real searches from the earlier pilot. The direct rendering kept ${sum(row.fields, (x) => x.ids[1])} IDs and ${sum(row.fields, (x) => x.urls[1])} URLs from those same responses. The final three columns are separate controlled support tasks. Both URL checks passed in ${audits.filter((x) => x.canonical.pass && x.embedded.pass).length}/${audits.length} trials. A receipt-based tool in the last arm could recover original JSON. That feature belongs to this experiment.
${p === "tavily" ? "\n## Rebuilding the review queue\n\n" + queueResults(r) + "\n" : ""}
## What did it cost to reach the same decision?

Terra first screened three SQLite releases by date. After submission it had to recognize two file hashes and a source identifier, classify all three and choose the eligible artifact. Each pass requires six supported facts and both correct decisions. The second round reversed which path went first.

| Order | Path | Pass | Supported | Ready / reused¹ | Searches / reads | Later requests | Input | Seconds | Inference | Service | Total |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${trials.map((x) => "| " + [x.round + (x.first ? "a" : "b"), x.channel.toUpperCase(), x.pass ? "yes" : "no", fraction(x.claims.filter((c) => c.grounded).length, 6), x.fields.filter((f) => f.ready).length + " / " + x.fields.filter((f) => f.reused).length, x.searches + " / " + x.reads, x.followup, integer(x.input), (x.ms / 1e3).toFixed(2), usd(x.inference), usd(x.service), usd(x.total)].join(" | ") + " |").join("\n")}

¹ Ready counts later facts already available when the first answer was submitted. Reused counts earlier references actually cited in the follow-up. Each attempt has three opportunities. Seconds exclude server startup. ${sum(trials, (t) => t.estimated)} of ${api.searches + api.reads + mcp.searches + mcp.reads} service operations needed fallback estimates.

**Both passed ${list((o) => o.api && o.mcp)} · API alone ${list((o) => o.api && !o.mcp)} · MCP alone ${list((o) => !o.api && o.mcp)} · Neither ${list((o) => !o.api && !o.mcp)}.** Mean cost per completed job was $${value.api.toFixed(5)} through the API and $${value.mcp.toFixed(5)} through MCP. MCP minus API was ${signed(delta(r, p, 1))} in the first order and ${signed(delta(r, p, 2))} in the second.

${note.cost} One repeated case cannot distinguish the package's effect on live costs from differences in planning, service responses or timing. [Inspect each cited passage](claims.csv).

## How much did the interface itself add?

Before the first retrieval, the only difference in each matched model request was the tool list. Across ${o.n} pairs on five tasks, the MCP menu added **${integer(o.min)} input tokens** each time. The serialized tools occupied ${integer(o.apiMenu)} bytes on the API path and ${integer(o.mcpMenu)} bytes on MCP. This includes the host's direct API guide, installed tool schemas and path-specific sandbox descriptions. The two inventory jobs took ${api.turns} generations through the API and ${mcp.turns} through MCP. Caching and subsequent choices affect the total charge. [First requests](openings.csv)

For the ${o.calls} inventory operations on the MCP path, we also held retrieval fixed. The original service responses totaled ${integer(o.upstream)} bytes. Native tool replies totaled ${integer(o.native)} bytes. After the host rendered these same observations with evidence references, the direct view used ${integer(o.direct)} bytes and the MCP view ${integer(o.mcp)} bytes. ${p === "firecrawl" ? "That is a net difference of just 21 bytes. The host collapses equivalent text and structured output before the model sees it. Counting both on the wire would overstate the input cost. " : ""}These UTF-8 lengths measure representation size and cannot be used as token counts. [Same-response delivery sizes](deliveries.csv)

## What else did we check?

The previous [four-question Terra pilot](../terra/${p}.md) passed ${primary.api}/8 API and ${primary.mcp}/8 MCP attempts under the initial checker and ${expanded.api}/8 and ${expanded.mcp}/8 under its expanded rule. A separate replay across eight older tasks found ${h.upstream}/${h.total} target facts upstream. The direct view exposed ${h.direct}, the MCP view ${h.mcp}. ${p === "firecrawl" ? "Two old histories lacked a final submission. Evidence availability does not repair a missing answer. The old 6/12 versus 1/12 result used a different runner and cannot establish a Firecrawl effect. " : ""}These are separate checks and contribute no passes to the new inventory task.

## Recommended change and retest

${note.change}

${note.test}
`;
}

export function article(r: Results) {
  const t = r.totals,
    a = recoveryValue(r, 0);
  const before = r.validation,
    after = r.reviewed;
  const sumDelta = sum(r.paired, (x) => x.delta);
  const firstTavily = delta(r, "tavily", 1);
  const attempts = r.live.length + r.recovery.length + r.audits.length + r.queue.length;
  const descriptions = { A0: "Search + fetch", A3: "Add recovery" };
  return (
    `# What can a search agent still do after the question changes?

**MCPJam · Web search · 18 December 2026 · GPT-6.1 Terra**

[Printable brief](brief.pdf) · [Open the offline report](index.html) · [Methods and reproduction](../../docs/comparison.md) · [Plan](../../docs/comparison-plan.md) · [Evidence](../../evidence/comparison/)

**All 16 live attempts reached the same supported decision. A later question about saved results exposed a difference.** When Terra had to route results using their original scores, the direct view supported seven of seven handoffs. Tavily's MCP view supported none. Giving the agent a way to reopen the original restored all seven. This was a targeted follow-up on actual stored results, separate from the live task.

| Server report | What the maintainer can act on |
|---|---|
${r.providerRows.map(({ p }) => "| [" + services[p] + "](" + p + ".md) | " + advice[p].headline + " " + advice[p].change + " |").join("\n")}

## 1 · A decision the original search did not anticipate

${queueResults(r)}

## 2 · Locate omissions before attributing a failure

Across ${sum(r.observed, (x) => x.calls)} actual searches in the earlier Terra study, ${sum(r.observed, (x) => x.urls[3])}/${sum(r.observed, (x) => x.hits)} result URLs reached the agent at their original positions. The direct rendering preserved all service IDs. ${sum(r.observed, (x) => x.ids[2])} survived the native packages and ${sum(r.observed, (x) => x.ids[3])} reached the MCP agent. Tavily contributed all 66 score observations. None survived its native search reply.

${fields(r)}

Three distinct checks share this table. Domain and date controls were captured at the outgoing request boundary against a **local fixture**. Direct requests forwarded all tested values. The next two columns use **recorded real responses**. The final columns use **synthetic two-hit responses** sent through the pinned packages, with the order reversed for a second run. Each path saw the same underlying result within its comparison. “With original” adds an experimental tool.

All 30 controlled trials passed both URL checks. Search ID recovery was ${r.arms.map((x) => arms[x.arm] + " " + fraction(x.ids, x.probes)).join(", ")}. It abstained on all six missing IDs and used the extra route six times. In the two synthetic Tavily triage tasks, the direct and enhanced paths each passed twice, while the native path passed neither. [Support trials](audit.csv) · [Request controls](../../evidence/comparison/controls.json)

## 3 · Price a verified outcome under live conditions

We asked Terra to screen three SQLite releases against a July 10, 2025 cutoff. Only after it submitted dates and a choice did it learn about the inventory. It had to match three partial identifiers to official pages, reject a source ID and a late build, and select artifact A from 3.50.2. A complete job requires all six cited claims, all dispositions and both decisions. The evidence rules stayed fixed.

**${t.n} matched pairs** · ${t.both} both passed · ${t.apiOnly} API only · ${t.mcpOnly} MCP only · ${t.neither} neither. Across ${t.requests} service operations the host blocked ${t.blocked} calls and recorded ${t.failed} failures. All ${sum(r.live, (x) => x.claims.filter((c) => c.grounded).length)} submitted claims had matching evidence.

| Service | API / job | MCP / job | Δ first | Δ reversed | Reused, API → MCP | Later calls, API → MCP |
|---|---:|---:|---:|---:|---:|---:|
${r.providerRows.map(({ p, api, mcp }) => "| [" + services[p] + "](" + p + ".md) | " + [usd(api.total / api.n), usd(mcp.total / mcp.n), signed(delta(r, p, 1)), signed(delta(r, p, 2)), api.reused + "/6 → " + mcp.reused + "/6", api.followup + " → " + mcp.followup].join(" | ") + " |").join("\n")}

Δ is MCP cost less API cost. Each service ran the same case twice, once per order. Reuse counts earlier references cited in the follow-up. The agent chose its own queries. These are end-to-end costs including service fees and inference. ${t.estimated} service operations used estimates. The net difference across eight pairs was ${signed(sumDelta)}. Omitting just the first Tavily pair changes it to ${signed(sumDelta - firstTavily)}. We keep that pair. A pooled winner would depend on a single run and an arbitrary workload mix. [All live attempts](inventory.csv) · [All 96 citations](claims.csv)

### Before the first search

We reconstructed both opening model requests in all 32 validation pairs and eight inventory pairs. The hashes matched the published records. Removing just the tool lists made each pair identical. **Each service had the same first-turn input difference on all ten of its pairs.** The difference includes this host's API guide and sandbox descriptions alongside the installed tool definitions. Cache reads and writes change the price of those tokens.

| Service | Pairs | Extra opening tokens on MCP | Inventory model turns, API → MCP | Same responses, direct bytes → MCP bytes |
|---|---:|---:|---:|---:|
${r.providerRows.map(({ p, overhead: o, api, mcp }) => "| " + [services[p], o.n, integer(o.min), api.turns + " → " + mcp.turns, integer(o.direct) + " → " + integer(o.mcp)].join(" | ") + " |").join("\n")}

Only the first two numeric columns combine opening requests from the two studies. The last column renders the same 35 inventory responses both ways. Firecrawl's original service bodies totaled 48,648 bytes and its native replies 100,390. After the host collapsed equivalent text and structured content, the two model views differed by just 21 bytes in aggregate. The opening menu and extra generations help explain where to investigate the live token difference. [Opening requests](openings.csv) · [Delivery sizes](deliveries.csv)

## 4 · What is recoverable after an interruption?

Four controlled workspaces preserve the objective and prior work. Every continuation still needs one new record. The richer MCP design adds history, overview and reopening. These are benchmark-owned designs. No provider receives a recovery score.

| Source | History | Tools | Complete | Searches | Duplicate fetches | Reopens | Failed calls | Prior cited | New cited | Inference |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
${r.interruption.map((x) => "| " + [x.transient ? "One-shot" : "Repeatable", x.history === "B0" ? "Full" : "Cleared", descriptions[x.variant as keyof typeof descriptions], fraction(x.pass, x.n), x.searches, x.repeated, x.reopens, x.failed, fraction(x.prior, x.needed), x.newCited, usd(x.inference, 6)].join(" | ") + " |").join("\n")}

With repeatable sources and cleared history, recovery avoided ${a.avoided} duplicate fetches at $${a.premium.toFixed(8)} extra inference for four jobs. It breaks even at **$${a.breakEven.toFixed(8)} per avoided fetch** if storage and reopening are free and avoided searches have no value. With one-shot sources, clearing history cost the basic design four completions and the richer design none. The difference in penalties is 100 percentage points on four constructed cases. [Individual continuations](recovery.csv)

## 5 · Reconcile the earlier studies

The [32-pair pilot](../terra/README.md) passed ${before.api}/32 and ${before.mcp}/32 with the original checker. It had ${before.both} joint passes, ${before.apiOnly} API-only, ${before.mcpOnly} MCP-only and ${before.neither} joint misses. The [expanded evidence rule](../../docs/terra-review.md) passed ${after.api}/32 and ${after.mcp}/32. Both the pilot and the new inventory case reached a completion ceiling under their respective final checks.

For eight earlier questions, we rendered the same ${sum(r.history, (x) => x.calls)} successful calls from ${r.history.length} recorded MCP sessions through both current views. Of ${sum(r.history, (x) => x.fields)} target fields, ${sum(r.history, (x) => x.upstream)} were recognizable upstream. All of those survived both views. Two Firecrawl histories lacked final submissions. This measures available evidence only. No earlier agent scores are imported or reconstructed.

| Saved task | Sessions | Calls | Target fields | Upstream | Direct view | MCP view |
|---|---:|---:|---:|---:|---:|---:|
${Object.entries(taskNames)
  .map(([key, label]) => {
    const rows = r.history.filter((x) => x.task === key);
    return (
      "| " +
      [
        label,
        rows.length,
        ...(["calls", "fields", "upstream", "direct", "mcp"] as const).map((k) =>
          sum(rows, (x) => x[k]),
        ),
      ].join(" | ") +
      " |"
    );
  })
  .join("\n")}

[Historical replay](history.csv) · [Archived methods](../../CALIBRATION.md)

## Scope and reproduction

This extension ran **${attempts} new Terra sessions** at **${usd(t.live + t.control, 6)}** in reference charges. Live work accounted for ${usd(t.live, 6)} and fixed-response, queue and recovery work for ${usd(t.control, 6)}. The earlier pilot and historical studies are excluded. No charge is assigned to local fixture retrievals or human review. These are recorded estimates, not invoices.

The sample is small and purposive. Versions, enabled tools and the host matter. A new search, different tool selection or a different customer workload can change the outcome. The next validation should measure how often real handoffs require these fields, what unresolved work costs and whether a minimal structured return performs as well as the full original.

From a clean install run ` +
    "`npm run comparison:check`" +
    ` to regrade the compact packets and check the generated figures. The [guide](../../docs/comparison.md) explains what requires the original private captures. [Batch ledger](batches.csv) · [Machine-readable results](results.json)

Evidence fingerprint ${r.stamp}
`
  );
}
