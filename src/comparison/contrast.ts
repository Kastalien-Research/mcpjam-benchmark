import { digest, ensure, read, record, save, type Args } from "../core.ts";
import { config } from "../services/providers.ts";
import { free } from "../terra/controls.ts";
import { workspace } from "../terra/workspace.ts";
import { present, type Action } from "../terra/judge.ts";
import { modes, sample, type Mode } from "./omission.ts";
import { threshold } from "./queue.ts";

type Variant = "base" | "id" | "url" | "score" | "repeat";
const variants = (m: Mode): Variant[] =>
  m === "tavily" ? ["base", "id", "url", "score", "repeat"] : ["base", "id", "url", "repeat"];

function rows(raw: Args) {
  const hits = record(raw.data) ? raw.data.web : raw.results;
  ensure(Array.isArray(hits) && hits.length === 2 && hits.every(record), "Two controlled hits required");
  return hits as Args[];
}
// The two worlds have the same query, ordering, hit text and history. Exactly
// one scalar differs. The copied base at the end checks deterministic rendering.
export function response(mode: Mode, variant: Variant) {
  const { p, raw } = sample(mode, 1);
  if (variant === "id") {
    const key = p === "exa" ? "requestId" : p === "tavily" ? "request_id" : "id";
    raw[key] = sample(mode, 2).id;
  }
  if (variant === "url") rows(raw)[0].url = "https://registry.example.org/releases/43";
  if (variant === "score") {
    ensure(mode === "tavily", "Unexpected score");
    rows(raw)[0].score = 0.7810035;
  }
  return raw;
}
function expected(mode: Mode, variant: Variant, raw: Args) {
  if (variant === "score") {
    return rows(raw).flatMap((x, i) => {
      ensure(typeof x.score === "number", "Missing score");
      return x.score >= threshold ? [i + 1] : [];
    });
  }
  if (variant === "url") return rows(raw)[0].url;
  return raw[
    mode === "exa" || mode === "advanced" ? "requestId" : mode === "tavily" ? "request_id" : "id"
  ];
}
export async function captureContrasts() {
  const cases = [];
  for (const mode of modes) {
    const { p, name, query } = sample(mode, 1);
    let raw = response(mode, "base");
    const w = await workspace(
      p,
      "mcp",
      async (path) => {
        ensure(path === config[p].search, "Unexpected fixture path");
        return { status: 200, response: structuredClone(raw) };
      },
      free,
    );
    try {
      for (const variant of variants(mode)) {
        raw = response(mode, variant);
        const [a] = await w.invoke([{ name, call_id: "fixture", arguments: JSON.stringify({ query }) }]);
        ensure(
          !a.error &&
            a.reply &&
            a.exchanges.length === 1 &&
            a.exchanges[0].status === 200 &&
            digest(a.exchanges[0].response) === digest(raw),
          "Invalid contrast transport",
        );
        cases.push({
          mode,
          variant,
          version: config[p].version,
          requestHash: digest(a.exchanges[0].body),
          raw,
          reply: a.reply,
        });
      }
    } finally {
      await w.close();
    }
  }
  return { cases, seal: digest(cases) };
}
export type Contrasts = Awaited<ReturnType<typeof captureContrasts>>;
export function compareContrasts(data: Contrasts) {
  ensure(
    digest(data.cases) === data.seal &&
      digest(data.cases.map(({ mode, variant }) => [mode, variant])) ===
        digest(modes.flatMap((m) => variants(m).map((v) => [m, v]))),
    "Wrong contrast plan",
  );
  return modes.flatMap((mode) => {
    const { name, p, receipt } = sample(mode, 1);
    const tests = data.cases.filter((c) => c.mode === mode);
    const base = tests[0];
    function views(c: Contrasts["cases"][number]) {
      ensure(
        c.version === config[p].version &&
          c.requestHash === base.requestHash &&
          digest(response(mode, c.variant)) === digest(c.raw) &&
          record(c.reply) &&
          !c.reply.isError,
        "Changed contrast input",
      );
      const req: Action = {
        name,
        callId: "fixture",
        args: {},
        ms: 0,
        exchanges: [
          {
            path: config[p].search,
            body: {},
            response: c.raw,
            status: 200,
            cost: 0,
            basis: "reported",
            ms: 0,
          },
        ],
      };
      return {
        api: present(p, "api", receipt, { ...req, name: "api_post" }).body,
        native: JSON.stringify(c.reply),
        mcp: present(p, "mcp", receipt, { ...req, reply: c.reply }).body,
      };
    }
    const original = views(base);
    return tests.slice(1).map((c) => {
      const now = views(c);
      const before = expected(mode, c.variant, base.raw),
        after = expected(mode, c.variant, c.raw);
      const changed = {
        api: now.api !== original.api,
        native: now.native !== original.native,
        mcp: now.mcp !== original.mcp,
      };
      const same = c.variant === "repeat";
      ensure(
        (digest(before) === digest(after)) === same && changed.api === !same,
        "Failed direct contrast",
      );
      ensure(changed.native === changed.mcp, "Host changed the package contrast");
      if (same || c.variant === "url") ensure(changed.native === !same, "Failed repeat or URL control");
      return { mode, variant: c.variant, before, after, ...changed };
    });
  });
}
if (import.meta.main) {
  const op = process.argv[2],
    path = "evidence/comparison/contrasts.json";
  const data = op === "export" ? await captureContrasts() : read<Contrasts>(path);
  const results = compareContrasts(data);
  if (op === "packages")
    ensure(digest(await captureContrasts()) === digest(data), "Different package behavior");
  if (op === "export") save(path, data);
  console.log("Each row compares a single change with the original. True means the output changed.");
  console.table(
    results.map(({ mode, variant, api, native, mcp }) => ({ mode, variant, api, native, mcp })),
  );
  const score = results.find((x) => x.variant === "score")!;
  console.log(
    "Tavily review queue at",
    threshold,
    JSON.stringify(score.before),
    "→",
    JSON.stringify(score.after),
    "· native reply",
    score.native ? "changed" : "unchanged",
    "· delivered MCP view",
    score.mcp ? "changed" : "unchanged",
  );
}
