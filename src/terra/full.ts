import { ensure } from "../core.ts";
import { researchOpenings } from "../comparison/overhead.ts";
import { freshNames, type FreshTask } from "../passages/fresh.ts";
import { schedule as original } from "../services/schedule.ts";
import { providers } from "../services/providers.ts";
import { openArchives } from "./archive.ts";
import { pairs, summary, dollars, services, type Pair, type Assignment } from "./results.ts";
import type { Channel } from "./protocol.ts";

// Read the original study only for the assignments. Its scores and model never
// enter this comparison. Each new path must have a distinct live trace.
export function checkMatrix(rows: Pair[]) {
  const expected = new Set(
    original
      .filter((d) => d.suite.startsWith("fresh-"))
      .flatMap((d) => d.jobs.map((j) => [j.provider, j.task, d.round, j.channel].join("/"))),
  );
  ensure(expected.size === 128 && freshNames.length === 8, "Original research matrix changed");
  const traces = new Set<string>();
  for (const row of rows) {
    for (const channel of ["api", "mcp"] as const) {
      const { traceHash } = row[channel];
      ensure(
        expected.delete([row.provider, row.task, row.round, channel].join("/")),
        "Unexpected or duplicate assignment",
      );
      ensure(!traces.has(traceHash), "Reused live trace");
      traces.add(traceHash);
    }
    if (row.round === 2)
      ensure(
        rows.some(
          (d) =>
            d.provider === row.provider && d.task === row.task && d.round === 1 && d.first !== row.first,
        ),
        "Order must reverse",
      );
  }
  ensure(!expected.size, "Incomplete research matrix. Missing " + [...expected].join(", "));
}

export const archiveDir = (batch: string) => (batch.startsWith("terra-full-") ? "terra-full" : "terra");
export function fullStudy() {
  const pilot = openArchives();
  const extra = openArchives("evidence/terra-full");
  ensure(
    extra.length === 8 &&
      extra.every(
        (b) => b.manifest.design.mode === "live" && archiveDir(b.manifest.design.label) === "terra-full",
      ),
    "Unexpected completion batch",
  );
  const all = [...pilot, ...extra];
  const rows = pairs(all);
  checkMatrix(rows);
  const live = all.filter((b) => b.manifest.design.mode === "live");
  ensure(
    summary(rows).cost === live.reduce((n, b) => n + b.complete.charge, 0),
    "Research total disagrees with live batches",
  );
  const frozenCost = pilot
    .filter((b) => b.manifest.design.mode === "frozen")
    .reduce((n, b) => n + b.complete.charge, 0);
  const openings = researchOpenings(live);
  ensure(openings.length === rows.length, "Incomplete opening comparisons");
  const menu = Object.fromEntries(
    providers.map((p) => {
      const values = openings.filter((o) => o.p === p).map((o) => o.additional);
      const lo = Math.min(...values),
        hi = Math.max(...values);
      return [
        p,
        lo === hi
          ? lo.toLocaleString("en-US")
          : lo.toLocaleString("en-US") + " to " + hi.toLocaleString("en-US"),
      ];
    }),
  );
  return { rows, live, frozenCost, openings, menu };
}

export const families: [string, FreshTask[]][] = [
  ["SQLite", ["sqlite43", "sqlite49"]],
  ["Node.js", ["node22", "node24"]],
  ["Python", ["python39", "python312"]],
  ["BLS", ["employment", "prices"]],
];
export const tasks = families.flatMap(([, names]) => names);
export const serviceGroups = (rows: Pair[]): [string, Pair[]][] =>
  providers.map((p) => [`[${services[p]}](${p}.md)`, rows.filter((d) => d.provider === p)]);
export const rounds = (rows: Pair[]): [string, Pair[]][] =>
  [1, 2].map((r) => [r === 1 ? "Round 1" : "Reversed order", rows.filter((d) => d.round === r)]);
export const points = (diff: number) => (diff > 0 ? "+" : "") + (diff * 100).toFixed(1);

export function supportedClaims(
  rows: Pair[],
  channel: Channel,
  rule: "primary" | "reviewed" = "primary",
) {
  return rows.flatMap((d) => d[channel].claims).filter((c) => c[rule]).length;
}

export function outcomeNote(rows: Pair[]) {
  const s = summary(rows),
    t = summary(rows, "reviewed");
  const a = resources(rows, "api"),
    m = resources(rows, "mcp");
  const moneyChange = m.charge - a.charge;
  const direction = moneyChange < 0 ? "less" : "more";
  return [
    `The original rule passed **${s.api}/${s.n} API** and **${s.mcp}/${s.n} MCP** attempts. The expanded check passed **${t.api}/${t.n} API** and **${t.mcp}/${t.n} MCP** on the same submissions.`,
    `The API supported ${supportedClaims(rows, "api")}/${s.n * 3} individual claims under the original rule and MCP supported ${supportedClaims(rows, "mcp")}/${s.n * 3}.`,
    moneyChange === 0
      ? "The two paths had the same total cost."
      : `Across all ${s.n} jobs, MCP cost ${dollars(Math.abs(moneyChange))} ${direction} (${((100 * Math.abs(moneyChange)) / a.charge).toFixed(1)}% ${direction}) than the API. Both paths include model and service charges.`,
  ].join(" ");
}

export function resources(rows: Pair[], channel: Channel) {
  const list = rows.map((d) => d[channel]);
  const sum = (fn: (a: Assignment) => number) => list.reduce((s, a) => s + fn(a), 0);
  const charge = sum((a) => a.charge);
  const unit = (rule: "primary" | "reviewed") => {
    const n = list.filter((a) => a[rule]).length;
    return n ? dollars(charge / n) : "—";
  };
  return {
    charge,
    requests: sum((a) => a.requests),
    input: sum((a) => a.input),
    output: sum((a) => a.output),
    inference: sum((a) => a.inference),
    service: sum((a) => a.service),
    errors: sum((a) => a.errors),
    blocked: sum((a) => a.blocked),
    unit: unit("primary"),
    alternate: unit("reviewed"),
  };
}

export function costTable(groups: [string, Pair[]][]) {
  return [
    "| Sample | Path | Requests | Input tokens | Inference | Service | Total | Per pass | Per expanded pass |",
    "|---|---|---:|---:|---:|---:|---:|---:|---:|",
    ...groups.flatMap(([name, group]) =>
      (["api", "mcp"] as const).map((channel) => {
        const r = resources(group, channel);
        return `| ${name} | ${channel.toUpperCase()} | ${r.requests} | ${r.input.toLocaleString("en-US")} | ${dollars(r.inference)} | ${dollars(r.service)} | ${dollars(r.charge)} | ${r.unit} | ${r.alternate} |`;
      }),
    ),
    "",
    "Per pass divides the entire path’s cost, including unsuccessful attempts, by its fully supported completions. Expanded uses the same spend with the alternate evidence check. Input counts include repeated context. These are reference costs, not account invoices.",
  ].join("\n");
}

export function sensitivity(rows: Pair[]) {
  return [
    "| Omitted family | Pairs left | API | MCP | MCP minus API (pp) | Expanded (pp) |",
    "|---|---:|---:|---:|---:|---:|",
    ...families.map(([name, member]) => {
      const rest = rows.filter((d) => !member.includes(d.task));
      const s = summary(rest),
        t = summary(rest, "reviewed");
      return `| ${name} | ${s.n} | ${s.api} | ${s.mcp} | ${points(s.difference)} | ${points(t.difference)} |`;
    }),
  ].join("\n");
}
