import { bytes, digest, ensure } from "../core.ts";
import { type FreshTask } from "../passages/fresh.ts";
import { authority } from "./bls.ts";
import { entries } from "../services/meter.ts";
import { config, type Provider } from "../services/providers.ts";
import { sourceURL } from "../services/study.ts";
import { sections } from "./evidence.ts";
import { present, support, type Action, type Receipt } from "./judge.ts";
import { brief, type Stage } from "./protocol.ts";

// A paired observation on the same HTTP response. Neither the hypothetical
// direct view nor the upstream evidence enters the MCP message.
export function compareDelivery(p: Provider, task: FreshTask, session: string, a: Action) {
  if (!a.reply || !a.exchanges.some((e) => e.status === 200)) return;
  const real = present(p, "mcp", session, a);
  const raw = present(p, "api", session, { ...a, name: "api_post", reply: undefined, error: undefined });
  const docs = a.exchanges.flatMap((e) => (e.status === 200 ? entries(p, e.path, e.response) : []));
  const fields = ([0, 1] as Stage[]).flatMap((stage) =>
    Object.entries(brief(task, stage).facts).map(([key, rule]) => {
      const eligible = docs.filter(
        (item) => authority(sourceURL(item), true) === authority(rule.url, true),
      );
      const originals = eligible.flatMap((item) =>
        sections(p, item).flatMap((s) => {
          const marker = support(task, key, s, true);
          return marker ? [{ marker, sourceHash: digest(item) }] : [];
        }),
      );
      const find = (cards: Receipt[]) => {
        for (const r of cards) {
          if (authority(r.url, true) !== authority(rule.url, true)) continue;
          const marker = support(task, key, r.text, true);
          const source = originals.find((x) => x.marker === marker);
          if (source) return { ref: r.ref, marker: source.marker, sourceHash: source.sourceHash };
        }
      };
      return { stage, key, originals, direct: find(raw.receipts), mcp: find(real.receipts) };
    }),
  );
  return {
    package: config[p].version,
    rawBytes: bytes(raw.body),
    mcpBytes: bytes(real.body),
    nativeBytes: bytes(JSON.stringify(a.reply)),
    directHash: raw.deliveryHash,
    mcpHash: real.deliveryHash,
    fields,
  };
}
export type Comparison = NonNullable<ReturnType<typeof compareDelivery>>;
export function coverage(task: FreshTask, events: { stage: number; comparison: Comparison }[]) {
  return ([0, 1] as Stage[]).flatMap((stage) =>
    Object.keys(brief(task, stage).facts).map((key) => {
      const selected = events
        .filter((e) => e.stage <= stage)
        .map((e) => {
          const f = e.comparison.fields.find((x) => x.key === key && x.stage === stage);
          ensure(f, "Missing field comparison");
          for (const hit of [f.direct, f.mcp])
            if (hit)
              ensure(
                f.originals.some((x) => x.sourceHash === hit.sourceHash && x.marker === hit.marker) &&
                  support(task, key, hit.marker, true) === hit.marker,
                "Unpaired field comparison",
              );
          return f;
        });
      return {
        key,
        upstream: selected.some((f) => f.originals.length > 0),
        direct: selected.some((f) => !!f.direct),
        mcp: selected.some((f) => !!f.mcp),
      };
    }),
  );
}
