import { read, ensure, digest } from "../core.ts";
import { providers, type Provider } from "../services/providers.ts";
import { openArchives } from "../terra/archive.ts";
import { pairs, summary } from "../terra/results.ts";
import { replayControlled, suites, type Controlled } from "./controlled.ts";
import { probeScore, service } from "./omission.ts";
import { recoveryScore } from "./recovery.ts";
import { replayFields, type Observed } from "./observed.ts";
import { compareControls, type Controls } from "./controls.ts";
import { replayHistorical, type Historical } from "./historical.ts";
import { replayLive, liveScore, type Inventory } from "./live.ts";
import { release, requirements } from "./inventory.ts";
import { decode, type Channel } from "../terra/protocol.ts";
import { checkQueue, lists, threshold, type Queue } from "./queue.ts";
import { compareContrasts, type Contrasts } from "./contrast.ts";
import { replayOverhead, type Overhead } from "./overhead.ts";

export const sum = <T>(rows: T[], fn: (v: T) => number) => rows.reduce((s, r) => s + fn(r), 0);
const at = <T>(s: string) => read<T>("evidence/comparison/" + s + ".json");
export function comparison() {
  const fixture = at<Contrasts>("contrasts");
  const contrasts = compareContrasts(fixture);
  const controlled = suites.map((s) => {
    const data = at<Controlled>(s);
    ensure(data.suite === s, "Wrong controlled batch");
    replayControlled(data);
    return data;
  });
  const audits = controlled.flatMap((d) =>
    d.packets.flatMap((packet) => {
      if (!("job" in packet)) return [];
      const { mode } = packet.job;
      const score = probeScore(packet, d.renderings.find((r) => r.mode === mode)!);
      return [{ ...packet.job, p: service(mode), ...score }];
    }),
  );
  const recovery = controlled.flatMap((d) =>
    d.packets.flatMap((packet) => {
      if (!("cond" in packet)) return [];
      const { cond } = packet;
      const score = recoveryScore(packet);
      return [{ ...cond, ...score }];
    }),
  );
  const interruption = [false, true].flatMap((transient) =>
    ["B0", "B1"].flatMap((history) =>
      ["A0", "A3"].map((variant) => {
        const rows = recovery.filter(
          (x) => x.transient === transient && x.history === history && x.variant === variant,
        );
        ensure(rows.length === 4, "Missing continuation");
        return {
          transient,
          history,
          variant,
          n: rows.length,
          pass: rows.filter((x) => x.pass).length,
          searches: sum(rows, (x) => x.recovery.searches),
          fetches: sum(rows, (x) => x.recovery.fetches),
          repeated: sum(rows, (x) => x.recovery.duplicateFetches),
          reopens: sum(rows, (x) => x.reopens),
          failed: sum(rows, (x) => x.recovery.failedCalls),
          prior: sum(rows, (x) => x.recovery.priorCited),
          needed: sum(rows, (x) => x.recovery.priorRequired),
          newCited: sum(rows, (x) => x.recovery.newCited),
          inference: sum(rows, (x) => x.inference),
          modelMs: sum(rows, (x) => x.modelMs),
        };
      }),
    ),
  );
  const archived = at<Observed>("fields");
  const observed = replayFields(archived);
  const { multi, ...triage } = lists(archived);
  const queueBatch = at<Queue>("queue");
  const queue = checkQueue(queueBatch, multi);
  const scores = multi.map((v) => v.hits.map((h) => h.scores![0]!));
  const arms = (["api", "mcp", "reopen"] as const).map((arm) => {
    const probes = audits.filter((x) => x.arm === arm);
    const branch = queue.filter((x) => x.arm === arm);
    return {
      arm,
      probes: probes.length,
      urls: probes.filter((x) => x.canonical.pass && x.embedded.pass).length,
      ids: probes.filter((x) => x.searchID.pass).length,
      idAbstentions: probes.filter((x) => x.searchID.abstained).length,
      probeOpens: probes.filter((x) => x.reopened).length,
      probeCost: sum(probes, (x) => x.inference),
      lists: branch.length,
      counts: branch.filter((x) => x.control).length,
      complete: branch.filter((x) => x.pass).length,
      abstentions: branch.filter((x) => x.abstained).length,
      unsupported: branch.filter((x) => x.unsupported).length,
      opens: branch.filter((x) => x.reopened).length,
      queueCost: sum(branch, (x) => x.inference),
    };
  });
  const controls = compareControls(at<Controls>("controls"));
  const history = replayHistorical(at<Historical>("history"));
  const priorArchives = openArchives();
  const prior = pairs(priorArchives);
  const batches = [1, 2].map((n) => {
    const data = at<Inventory>("inventory" + n);
    ensure(data.round === n, "Wrong live round");
    replayLive(data);
    return data;
  });
  const overhead = at<Overhead>("overhead");
  const { firstTurns, deliveries } = replayOverhead(overhead, priorArchives, batches);
  const live = batches.flatMap((data) =>
    data.packets.map((packet, i) => {
      const score = liveScore(packet);
      const answers = packet.turns.flatMap((t) =>
        t.answer ? [decode(t.answer) as Record<string, unknown>] : [],
      );
      const observed = packet.turns.flatMap((t) => t.calls.flatMap((c) => c.evidence));
      const claims = score.fields.map((f, j) => {
        const a = answers[j < 3 ? 0 : 1][f.name] as {
            value: string | null;
            ref: string | null;
            action?: string;
          },
          ev = observed.find((w) => w.field === f.name && w.ref === a.ref);
        return {
          ...f,
          value: a.value,
          ref: a.ref,
          action: a.action,
          expected: requirements[j].value,
          source: release(requirements[j].index),
          proof: ev?.passage,
          url: ev?.url,
        };
      });
      return {
        ...packet.job,
        first: i % 2 === 0,
        ...score,
        claims,
        choice: answers[0].choice as string | null,
        shipLabel: answers[1].ship as string | null,
        trace: packet.traceHash,
      };
    }),
  );
  ensure(new Set(live.map((l) => l.trace)).size === live.length, "Duplicate trace");
  const providerRows = providers.map((p) => {
    const rounds = batches.map(({ round }) => {
      const find = (channel: Channel) =>
        live.find((x) => x.provider === p && x.round === round && x.channel === channel)!;
      const api = find("api"),
        mcp = find("mcp");
      ensure(api.first !== mcp.first, "Unpaired comparison");
      return { round, api, mcp };
    });
    ensure(rounds[0].api.first !== rounds[1].api.first, "No order reversal");
    const historyRows = history.filter((x) => x.provider === p);
    const baseline = prior.filter((x) => x.provider === p);
    const historical = {
      upstream: sum(historyRows, (x) => x.upstream),
      direct: sum(historyRows, (x) => x.direct),
      mcp: sum(historyRows, (x) => x.mcp),
      total: sum(historyRows, (x) => x.fields),
    };
    const fields = observed.filter((x) => x.p === p);
    const starts = firstTurns.filter((x) => x.p === p);
    const matched = deliveries.filter((x) => x.p === p);
    const overheadRow = {
      n: starts.length,
      min: Math.min(...starts.map((x) => x.additional)),
      max: Math.max(...starts.map((x) => x.additional)),
      apiMenu: starts[0].apiMenuBytes,
      mcpMenu: starts[0].mcpMenuBytes,
      calls: matched.length,
      upstream: sum(matched, (x) => x.upstream),
      native: sum(matched, (x) => x.native),
      direct: sum(matched, (x) => x.direct),
      mcp: sum(matched, (x) => x.mcp),
    };
    const metrics = (channel: "api" | "mcp") => {
      const rows = rounds.map((r) => r[channel]);
      return {
        n: rows.length,
        pass: rows.filter((x) => x.pass).length,
        correct: rows.filter((x) => x.correct).length,
        supported: sum(rows, (x) => x.fields.filter((f) => f.grounded).length),
        reused: sum(rows, (x) => x.fields.filter((f) => f.reused).length),
        ready: sum(rows, (x) => x.fields.filter((f) => f.ready).length),
        searches: sum(rows, (x) => x.searches),
        reads: sum(rows, (x) => x.reads),
        followup: sum(rows, (x) => x.followup),
        input: sum(rows, (x) => x.input),
        turns: sum(rows, (x) => x.turns),
        ms: sum(rows, (x) => x.ms),
        total: sum(rows, (x) => x.total),
        baseline: sum(baseline, (x) => x[channel].charge),
      };
    };
    return {
      p,
      overhead: overheadRow,
      historical,
      fields,
      api: metrics("api"),
      mcp: metrics("mcp"),
      primary: summary(baseline),
      expanded: summary(baseline, "reviewed"),
    };
  });
  const paired = batches.flatMap((b) =>
    providers.map((p) => {
      const rows = live.filter((x) => x.round === b.round && x.provider === p);
      const api = rows.find((x) => x.channel === "api")!,
        mcp = rows.find((x) => x.channel === "mcp")!;
      return { p, round: b.round, api: api.pass, mcp: mcp.pass, delta: mcp.total - api.total };
    }),
  );
  const totals = {
    n: paired.length,
    both: paired.filter((x) => x.api && x.mcp).length,
    apiOnly: paired.filter((x) => x.api && !x.mcp).length,
    mcpOnly: paired.filter((x) => !x.api && x.mcp).length,
    neither: paired.filter((x) => !x.api && !x.mcp).length,
    correct: live.filter((x) => x.correct).length,
    blocked: sum(live, (x) => x.blocked),
    failed: sum(live, (x) => x.failed),
    estimated: sum(live, (x) => x.estimated),
    requests: sum(live, (x) => x.reads + x.searches),
    live: sum(batches, (b) => b.charge),
    control: sum(controlled, (b) => b.charge) + queueBatch.charge,
  };
  const bill = [...controlled, ...batches, queueBatch]
    .map((b) => ({ label: b.label, charge: b.charge, start: b.start, end: b.end, seal: b.seal }))
    .sort((a, b) => a.start.localeCompare(b.start));
  ensure(
    new Set(bill.map((b) => b.label)).size === bill.length &&
      bill.every((b, i) => b.start <= b.end && (i === 0 || b.start >= bill[i - 1].end)) &&
      sum(bill, (b) => b.charge) === totals.live + totals.control,
    "Inconsistent batch ledger",
  );
  return {
    firstTurns,
    deliveries,
    contrasts,
    fixtures: fixture.cases,
    queue,
    triage,
    scores,
    threshold,
    arms,
    audits,
    recovery,
    interruption,
    observed,
    controls,
    history,
    live,
    providerRows,
    paired,
    totals,
    bill,
    validation: summary(prior),
    reviewed: summary(prior, "reviewed"),
    stamp: digest([
      bill,
      archived.seal,
      at<Controls>("controls").seal,
      at<Historical>("history").seal,
      fixture.seal,
      overhead.seal,
    ]),
  };
}
export type Results = ReturnType<typeof comparison>;
export function queueValue(r: Results, unresolvedUSD: number) {
  ensure(Number.isFinite(unresolvedUSD) && unresolvedUSD >= 0, "Expected a nonnegative rework cost");
  const [, native, open] = r.arms;
  const restored = open.complete - native.complete;
  const premium = (open.queueCost - native.queueCost) / 1e9;
  ensure(
    open.lists === native.lists && restored > 0,
    "Break-even requires additional completed handoffs",
  );
  return {
    restored,
    premium,
    breakEven: premium / restored,
    saving: restored * unresolvedUSD - premium,
  };
}
export function recoveryValue(r: Results, duplicateUSD: number) {
  ensure(Number.isFinite(duplicateUSD) && duplicateUSD >= 0, "Expected a nonnegative fetch fee");
  const [basic, richer] = r.interruption.filter((x) => !x.transient && x.history === "B1");
  const avoided = basic.repeated - richer.repeated;
  const premium = (richer.inference - basic.inference) / 1e9;
  ensure(
    basic.pass === richer.pass && avoided > 0,
    "Break-even requires equal success and fewer duplicate attempts",
  );
  return { avoided, premium, breakEven: premium / avoided, saving: avoided * duplicateUSD - premium };
}
export function economics(r: Results, reworkUSD: number, p?: Provider) {
  ensure(Number.isFinite(reworkUSD) && reworkUSD >= 0, "Expected a nonnegative review cost");
  const rows = r.live.filter((x) => !p || x.provider === p);
  const perJob = (c: string) => {
    const attempts = rows.filter((x) => x.channel === c);
    return sum(attempts, (x) => x.total / 1e9 + Number(!x.pass) * reworkUSD) / attempts.length;
  };
  const api = perJob("api"),
    mcp = perJob("mcp");
  return { api, mcp, saving: api - mcp };
}
