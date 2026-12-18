import type { Entry, Result } from "./record.ts";
import { ensure } from "../core.ts";

// A completed tool action can be formatted, recorded and never sent. The host
// sends all earlier turns with each request. Skip rejected actions, which don't
// create frames, and exclude all actions of the final turn, including batches.
export function delivered(e: Entry) {
  const end = e.turns
    .slice(0, -1)
    .flatMap((t) => t.actions)
    .filter((a) => !a.skip).length;
  const claims = e.packet.stages.flatMap((s) => Object.values(s.claims));
  const sent = (v?: number) => v !== undefined && v < end;
  return {
    end,
    fields: claims.length,
    prepared: claims.filter((c) => c.required?.display !== undefined).length,
    received: claims.filter((c) => sent(c.required?.display)).length,
    offered: claims.filter((c) => !!c.offered).length,
    idsReceived: claims.filter((c) => sent(c.offered?.action)).length,
  };
}
export function deliverySummary(rows: Result[]) {
  const packets = rows.map((r) => {
    const d = delivered(r.entry);
    ensure(
      d.received >= r.verdict.fields.filter((f) => f.supported).length &&
        (!r.verdict.pass || d.received === d.fields),
      "A graded claim lacked a delivered witness",
    );
    return d;
  });
  const sum = (k: keyof ReturnType<typeof delivered>) => packets.reduce((s, r) => s + r[k], 0);
  return {
    attempts: rows.length,
    passes: rows.filter((r) => r.verdict.pass).length,
    allPrepared: packets.filter((p) => p.prepared === p.fields).length,
    allReceived: packets.filter((p) => p.received === p.fields).length,
    fields: sum("fields"),
    prepared: sum("prepared"),
    received: sum("received"),
    offered: sum("offered"),
    idsReceived: sum("idsReceived"),
  };
}
