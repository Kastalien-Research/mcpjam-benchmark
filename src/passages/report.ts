import { ensure } from "../core.ts";
import { modes } from "./plan.ts";
import { differences, disagreement, paired, series, sum, type Measure, type Row } from "./metrics.ts";

const dollar = (v: number) => "$" + v.toFixed(6);
const signed = (n: number, places = 1) => (n > 0 ? "+" : "") + n.toFixed(places);
const div = (n: number, d: number) => n + "/" + d;
const delta = (a: number, b: number) => (a ? signed(100 * (b / a - 1)) + "%" : "—");
const ms = (u: number) => (u / 1000).toFixed(2);
const paths = ["api", "mcp"] as const;
const title: Record<string, string> = {
  primary: "Primary comparison",
  earlier: "Earlier snapshot",
  small: "Four-task replication",
  smoke: "Development · initial contract",
  clear: "Development · clarified contract",
};
type Cell = string | number;
function table(headers: string, rows: Cell[][]) {
  const labels = headers.split("|");
  const line = (cells: Cell[]) => "| " + cells.join(" | ") + " |";
  ensure(
    rows.every((r) => r.length === labels.length),
    "Inconsistent report table",
  );
  return [line(labels), line(labels.map(() => "---")), ...rows.map(line)].join("\n");
}

function matches(g: Row[]) {
  const out: Cell[][] = [];
  function add(group: Row[], fixed: string, factor: "mode" | "channel", a: string, b: string) {
    const d = differences(group, factor, a, b);
    const range = (drop: typeof d.dropTask, k: "points" | "dollarsPerJob" = "points") =>
      drop ? drop[k].map((v) => signed(v, k === "points" ? 1 : 6)).join(" … ") : "—";
    out.push([
      fixed,
      a + " → " + b,
      d.both,
      d.gained,
      d.lost,
      d.neither,
      signed(d.points),
      range(d.dropTask),
      range(d.dropFamily),
      signed(d.usd / d.n, 6),
      range(d.dropTask, "dollarsPerJob"),
      range(d.dropFamily, "dollarsPerJob"),
    ]);
  }
  for (const path of paths) {
    const a = g.filter((r) => r.channel === path);
    add(a, path, "mode", "plain", "point");
    add(a, path, "mode", "plain", "marked");
    add(a, path, "mode", "marked", "point");
  }
  for (const mode of modes)
    add(
      g.filter((r) => r.mode === mode),
      mode,
      "channel",
      "api",
      "mcp",
    );
  return table(
    "Fixed|Change|Both|Gain|Loss|Neither|Δ pp|Omit task|Omit family|Δ USD/job|Omit task, USD|Omit family, USD",
    out,
  );
}

function arms(g: Row[]) {
  return paths.flatMap((path) =>
    modes.map((mode) => {
      const group = g.filter((r) => r.channel === path && r.mode === mode);
      const total = (k: Measure) => sum(group, k);
      const n = group.length;
      return { name: path + " " + mode, n, group, total };
    }),
  );
}
function costs(g: Row[]) {
  return table(
    "Arm|Model calls|Actions|Exa calls|Tool errors|Input|Cached|Answers|Other out|All out|Model USD|Exa USD|Settled|Held|Total USD|Cache off|USD/pass",
    arms(g).map(({ name, total: t }) => [
      name,
      t("calls"),
      t("actions"),
      t("exaRequests"),
      t("toolErrors"),
      t("input"),
      t("cached"),
      t("answerTokens"),
      t("otherTokens"),
      t("output"),
      dollar(t("inferenceUSD")),
      dollar(t("exaUSD")),
      dollar(t("settledUSD")),
      dollar(t("reservedUSD")),
      dollar(t("totalUSD")),
      dollar(t("uncachedUSD")),
      t("strict") ? dollar(t("totalUSD") / t("strict")) : "—",
    ]),
  );
}
function changes(g: Row[]) {
  return table(
    "Path|Change|Answer tokens|All output|All input|Exa calls|Model USD|Settled USD|With holds|Cache off",
    paths.flatMap((path) => {
      const a = g.filter((r) => r.channel === path);
      return [
        ["plain", "point"],
        ["plain", "marked"],
        ["marked", "point"],
      ].map(([from, to]) => {
        const diff = (k: Measure) =>
          delta(
            sum(
              a.filter((r) => r.mode === from),
              k,
            ),
            sum(
              a.filter((r) => r.mode === to),
              k,
            ),
          );
        return [
          path,
          from + " → " + to,
          diff("answerTokens"),
          diff("output"),
          diff("input"),
          diff("exaRequests"),
          diff("inferenceUSD"),
          diff("settledUSD"),
          diff("totalUSD"),
          diff("uncachedUSD"),
        ];
      });
    }),
  );
}

function results(g: Row[]) {
  return table(
    "Arm|Strict|All values + decision|Values only|Decision only|Wrong decision given right values|Right result with weak support|Exhausted|Repeat flips",
    arms(g).map(({ name, n, total: t, group }) => {
      const d = disagreement(group);
      return [
        name,
        div(t("strict"), n),
        t("semantic"),
        t("allFacts"),
        t("decision"),
        t("interpretationError"),
        t("unsupportedResult"),
        group.filter((r) => r.status === "exhausted").length,
        d.pairs ? div(d.disagree, d.pairs) : "—",
      ];
    }),
  );
}
function repeatCosts(g: Row[]) {
  const rounds = [...new Set(g.map((r) => r.round))].sort();
  return table(
    "Path|Round|Plain pass|Point pass|Pairs with both submissions on both arms|Plain answers|Point answers|Δ answers|Δ USD/job with holds|Possible Δ USD/job",
    paths.flatMap((path) => {
      const group = g.filter((r) => r.channel === path);
      const blocks: (string | number)[] = rounds.length > 1 ? [...rounds, "All"] : ["All"];
      return blocks.map((round) => {
        const pairs = paired(
          group.filter((r) => round === "All" || r.round === round),
          "mode",
          "plain",
          "point",
        );
        const a = pairs.map((p) => p.first),
          b = pairs.map((p) => p.second);
        const n = pairs.length;
        const both = pairs.filter((p) => p.first.twoSubmissions && p.second.twoSubmissions);
        const before = sum(
            both.map((p) => p.first),
            "answerTokens",
          ),
          after = sum(
            both.map((p) => p.second),
            "answerTokens",
          );
        const bounds = [
          sum(b, "settledUSD") - sum(a, "totalUSD"),
          sum(b, "totalUSD") - sum(a, "settledUSD"),
        ];
        return [
          path,
          round,
          div(sum(a, "strict"), n),
          div(sum(b, "strict"), n),
          both.length,
          before,
          after,
          delta(before, after),
          signed((sum(b, "totalUSD") - sum(a, "totalUSD")) / n, 6),
          bounds.map((x) => signed(x / n, 6)).join(" … "),
        ];
      });
    }),
  );
}
function claims(g: Row[]) {
  return table(
    "Arm|Fields|Correct|Acquired|Via path|Visible|With ID|Supported|Correct but unsupported|Shown but unsupported|ID attempts|Resolved|Grounded IDs|Copies|Grounded copies",
    arms(g).map(({ name, total: t }) => [
      name,
      t("required"),
      t("correct"),
      t("acquired"),
      t("conveyed"),
      t("visible"),
      t("pointable"),
      t("supported"),
      t("correctUnsupported"),
      t("shownUnsupported"),
      t("refs"),
      t("resolved"),
      t("validRefs"),
      t("copies"),
      t("validCopies"),
    ]),
  );
}
function diagnostics(g: Row[]) {
  return table(
    "Arm|Two submissions|Every anchor visible|Every anchor labeled|Right result, weak support despite visibility|All claims grounded|Bad decision with all claims grounded|Bound to wrong passage|Label in quote|Estimated charges",
    arms(g).map(({ name, total: t }) => [
      name,
      t("twoSubmissions"),
      t("allVisible"),
      t("allPointable"),
      t("visibleUnsupportedResult"),
      t("allSupported"),
      t("groundedDecisionError"),
      t("wrongBoundPassage"),
      t("copiedLabels"),
      t("estimated"),
    ]),
  );
}
function formatChecks(g: Row[]) {
  return table(
    "Arm|Strict|Relax length and extra keys|Single opening recognized|Recognition grounded|Pass with single opening repair only",
    arms(g).map(({ name, total: t }) => [
      name,
      t("strict"),
      t("linkedResult"),
      t("singleClaim"),
      t("singleGrounded"),
      t("singleStrict"),
    ]),
  );
}
function binding(g: Row[]) {
  return table(
    "Arm|Supplied|Bound|Unbound|Bound to wrong page|Bad shape or absent|Missing ID|Wrong page|Long|Wrong passage|Unverified copy|Mixed|Copies with ID offered",
    arms(g).map(({ name, total: t }) => [
      name,
      t("supplied"),
      t("bound"),
      t("unbound"),
      t("wrongBound"),
      t("missing"),
      t("unresolved"),
      t("wrongAuthority"),
      t("tooLong"),
      t("wrongPassage"),
      t("unverified"),
      t("mixed"),
      t("copyWhenOffered"),
    ]),
  );
}
function resources(g: Row[]) {
  return table(
    "Arm|Labels|Added B|Carried B|Index B|Shown B|Displaced B|Displaced views|Truncated views|Lost anchors|Input stops|Admit without markers|Index ms|Lookup ms|Start s|Loop s",
    arms(g).map(({ name, total: t }) => [
      name,
      t("labels"),
      t("markerBytes"),
      t("carriedMarkerBytes"),
      t("indexBytes"),
      t("displayBytes"),
      t("clippedBytes"),
      t("clippedViews"),
      t("truncations"),
      t("displaced"),
      t("inputStop"),
      t("removableStop"),
      ms(t("indexMicros")),
      ms(t("lookupMicros")),
      ms(t("startupMs")),
      ms(t("ms")),
    ]),
  );
}
function tasks(g: Row[]) {
  const names = [...new Set(g.map((r) => r.task))].sort();
  return table(
    "Task|Path|Plain|Marked|Point|Both|Gain|Loss|Neither|Δ USD/job",
    names.flatMap((task) =>
      paths.map((path) => {
        const a = g.filter((r) => r.task === task && r.channel === path);
        const passes = modes.map((mode) =>
          a
            .filter((r) => r.mode === mode)
            .sort((x, y) => x.round - y.round)
            .map((r) => (r.strict ? "✓" : "×"))
            .join(" "),
        );
        const d = differences(a, "mode", "plain", "point");
        return [task, path, ...passes, d.both, d.gained, d.lost, d.neither, signed(d.usd / d.n, 6)];
      }),
    ),
  );
}
function special(g: Row[]) {
  return table(
    "Arm|October jobs|Stated null|Proved null|Asserted a value|List jobs|Omitted members|Extra members",
    arms(g).map(({ name, total: t }) => [
      name,
      t("gapJobs"),
      t("statedUnknown"),
      t("knownUnknown"),
      t("assertedOctober"),
      t("rosterJobs"),
      t("rosterMissing"),
      t("rosterExtra"),
    ]),
  );
}
function calculations(rows: Row[]) {
  const summarize = (name: string, rs: Row[]) => [
    name,
    rs.length,
    sum(rs, "wrongKeys"),
    sum(rs, "recomputable"),
    sum(rs, "changedDecision"),
    sum(rs, "decisionGained"),
    sum(rs, "decisionLost"),
    sum(rs, "strict"),
    sum(rs, "strictGained"),
    sum(rs, "strictLost"),
    sum(rs, "recomputedStrict"),
  ];
  const tasks = [...new Set(rows.map((r) => r.task))].sort();
  return table(
    "Group|Jobs|Key errors|Computable|Changed|Right decision gained|Right decision lost|Strict before|Strict gained|Strict lost|Strict after",
    [
      ...tasks.map((t) =>
        summarize(
          t,
          rows.filter((r) => r.task === t),
        ),
      ),
      summarize("All tasks", rows),
      ...arms(rows).map(({ name, group }) => summarize(name, group)),
    ],
  );
}

export function report(rows: Row[]) {
  const parts = [
    "# Passage experiment · tables",
    "Rebuild with `node src/passages/replay.ts --tables`. See the [interpretation](passages.md), [methods](../docs/passages-plan.md), [column definitions](../docs/passages-reproduction.md) and [assignment CSV](passages.csv).",
    "Read changes from left to right. Gain and loss refer to complete, grounded jobs. The differences in percentage points (pp) and USD per attempted job are second minus first. Omission ranges describe sensitivity to dropping every repeat of one task or source family at a time. A repeat flip is a change in strict outcome among pairs of rounds for the same task, path and format.",
    "Totals include failed jobs and count the maximum reserved cost for client rejections with no price. The settled column excludes these holds. Batch interruptions and preflight are separate. Answer tokens are tokens on submission turns. Other output includes tool requests. Cache off reprices observed inputs without discounts. USD/pass divides spending across all attempts by strict passes. No ratio is reported with zero passes. B means UTF-8 bytes. Added markers recur in the history counted under carried bytes. Wall times sum sequential jobs.",
    "Field counts are diagnostics. Supplied pairs can be bound to genuine text and still fail the specified authority or passage check. The six defect columns from bad shape through unverified copy assign one reason per faulty citation. Mixed formats and copies where the correct ID was offered are separate checks. A correct answer with insufficient evidence can fail strict grading.",
  ];
  const sections = Map.groupBy(rows, series);
  for (const [id, heading] of Object.entries(title)) {
    const g = sections.get(id);
    if (!g) continue;
    const major = ["primary", "earlier", "small"].includes(id);
    parts.push(
      "## " + heading,
      g[0].model +
        " · " +
        new Set(g.map((r) => r.task)).size +
        " tasks · " +
        g.length +
        " assignments · " +
        dollar(sum(g, "settledUSD")) +
        " settled + " +
        dollar(sum(g, "reservedUSD")) +
        " held on unpriced requests.",
      results(g),
    );
    if (major)
      parts.push(
        "### Matched outcomes",
        matches(g),
        "### Task outcomes",
        "Each mark is a complete job in round order. The paired comparison here is plain → point.",
        tasks(g),
      );
    parts.push(
      "### Evidence",
      claims(g),
      binding(g),
      diagnostics(g),
      "Format checks are independent, post hoc replays. One relaxes excess keys and quotation length. The other changes only the outer key of a single opening claim when its shape is unambiguous.",
      formatChecks(g),
    );
    if (major) parts.push(special(g));
    parts.push("### Execution", costs(g));
    if (major)
      parts.push(
        changes(g),
        "The following plain → point comparison restricts answer tokens to pairs in which both agents submitted both stages. This is a diagnostic selected after treatment. Passes and costs keep all assignments. The last column ranges over zero to the reserved price on each unpriced request independently.",
        repeatCosts(g),
      );
    parts.push(resources(g));
    if (major)
      parts.push(
        "### Exploratory calculation check",
        "Recompute an existing decision from the submitted operands when possible. This offline check is separate from the original scores. Task and arm breakdowns describe the same jobs. Key errors count jobs with any mismatched stage keys including an omitted response.",
        calculations(g),
      );
  }
  return parts.join("\n\n") + "\n";
}
