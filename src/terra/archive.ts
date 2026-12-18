import { join } from "node:path";
import { readFileSync } from "node:fs";
import { bytes, digest, ensure, read, save } from "../core.ts";
import { money, firstCap } from "../budget.ts";
import { type FreshTask } from "../passages/fresh.ts";
import { requiresSearch } from "../passages/tasks.ts";
import { config, type Provider } from "../services/providers.ts";
import { sourceURL, restricted } from "../services/study.ts";
import { replay, schedule } from "./cli.ts";
import { content, sections } from "./evidence.ts";
import { grade, present, support, type Receipt, type Submission } from "./judge.ts";
import { cost, unpack } from "./model.ts";
import { parseAnswer, protocol, model, type Stage } from "./protocol.ts";
import { audit, type Trace, type Report } from "./session.ts";
import { compareDelivery, coverage, type Comparison } from "./preservation.ts";

type Batch = ReturnType<typeof replay>;
// Extract a minimal, contiguous span of the actual decoded document. The raw
// paragraph and source object remain private. Never synthesize a quote from
// the expected value, a different field, or a concatenation of snippets.
function excerpt(task: FreshTask, key: string, s: string, required?: string) {
  const found = support(task, key, s, true, required);
  if (!found) return "";
  if (found.includes("\n")) return found;
  const same = (text: string) => support(task, key, text, true, required) === found;
  let lo = 0,
    hi = s.length;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (same(s.slice(0, mid))) hi = mid;
    else lo = mid;
  }
  const prefix = s.slice(0, hi);
  lo = 0;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (same(prefix.slice(mid))) lo = mid;
    else hi = mid;
  }
  const value = prefix.slice(lo);
  ensure(same(value) && value.length < 500, "Check source clipping");
  return value;
}

function witness(r: Receipt, key: string, p: Provider, task: FreshTask) {
  const text = excerpt(task, key, r.text);
  const target = support(task, key, r.text, true);
  const sources = r.upstream.flatMap((item) => {
    const extracts = sections(p, item)
      .map((s) => excerpt(task, key, s, target))
      .filter(Boolean);
    return extracts.length ? [{ url: sourceURL(item), spans: extracts, hash: digest(item) }] : [];
  });
  return {
    ref: r.ref,
    key,
    url: r.url,
    path: r.path,
    offset: r.offset,
    text,
    passageHash: digest(r.text),
    sources,
  };
}

// Whitelist every published field. Do not retain queries, JavaScript, complete
// documents, encrypted reasoning, or model/service credentials in this archive.
export function compact(trace: Trace) {
  const report = audit(trace);
  const { provider, task, session, channel } = trace.job;
  const turns = trace.turns.map((t) => {
    const { answer } = unpack(t.reply.output);
    const calls = t.actions.map((a) => {
      const v = present(provider, channel, session, a);
      const cited = v.receipts.flatMap((r) =>
        report.verdict.fields
          .filter((f) => f.ref === r.ref)
          .map((f) => witness(r, f.key, provider, task)),
      );
      const requests = a.exchanges.map((e) => ({
        path: e.path,
        status: e.status,
        cost: e.cost,
        basis: e.basis,
        ms: e.ms,
        restricted: restricted(provider, e.body),
        requestHash: digest(e.body),
        responseHash: digest(e.response),
        responseBytes: bytes(JSON.stringify(e.response)),
      }));
      return {
        name: a.name,
        callHash: digest(a.callId),
        failed: !!a.error,
        requests,
        ms: a.ms,
        cited,
        representation:
          a.reply === undefined
            ? a.name === "execute_js"
              ? "workspace"
              : "api"
            : content(a.reply).representation,
        bytes: bytes(v.body),
        deliveryHash: v.deliveryHash,
        comparison: channel === "mcp" ? compareDelivery(provider, task, session, a) : undefined,
      };
    });
    return {
      requestHash: t.requestHash,
      usage: t.reply.usage,
      ms: t.reply.ms,
      calls,
      ...(answer === undefined ? {} : { answer }),
    };
  });
  return { report, turns };
}
export type Packet = ReturnType<typeof compact>;
export type Archive = Omit<Batch, "reports"> & { packets: Packet[] };

export function pairedResponses(packet: Packet) {
  const events: { stage: number; comparison: Comparison }[] = [];
  let stage = 0;
  for (const t of packet.turns) {
    if (t.answer !== undefined) stage++;
    for (const call of t.calls) {
      const d = call.comparison;
      const expected = packet.report.channel === "mcp" && call.requests.some((e) => e.status === 200);
      ensure(!!d === expected, "Missing same-response comparison");
      if (!d) continue;
      ensure(
        d.package === packet.report.version &&
          d.mcpHash === call.deliveryHash &&
          d.mcpBytes === call.bytes &&
          d.rawBytes > 0 &&
          hash(d.directHash),
        "Mismatched comparison",
      );
      events.push({ stage, comparison: d });
    }
  }
  return { events, fields: coverage(packet.report.task, events) };
}

const hash = (s: string) => typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
function outcome(v: Report["verdict"]) {
  return {
    ...v,
    fields: v.fields.map(({ sourceHash, passageHash, ...f }) => ({
      ...f,
      linked: !!sourceHash,
      visible: !!passageHash,
    })),
  };
}
export function verifyPacket(packet: Packet, review = false) {
  pairedResponses(packet);
  const { report: r, turns } = packet;
  const { provider: p, channel, task } = r;
  const cfg = config[p],
    names = channel === "mcp" ? cfg.names : ["api_post"];
  ensure(
    r.model === model &&
      r.protocol === protocol &&
      r.version === cfg.version &&
      r.package === cfg.packageName &&
      hash(r.traceHash) &&
      count(r.ms),
    "Invalid assignment",
  );
  const delivered: Receipt[][] = [],
    submissions: Submission[] = [];
  const callIds = new Set<string>();
  let inference = 0,
    service = 0,
    input = 0,
    output = 0,
    written = 0,
    cached = 0,
    reasoning = 0,
    peakInput = 0;
  let searches = 0,
    requests = 0,
    unrestricted = 0,
    restrictedOpening = 0,
    blocked = 0,
    estimated = 0,
    toolErrors = 0;
  for (const t of turns) {
    ensure(hash(t.requestHash) && count(t.ms) && submissions.length < 2, "Unexpected generation");
    inference += cost(t.usage);
    input += t.usage.input;
    output += t.usage.output;
    cached += t.usage.cached;
    written += t.usage.written;
    reasoning += t.usage.reasoning;
    peakInput = Math.max(peakInput, t.usage.input);
    if (t.answer !== undefined) {
      ensure(t.calls.length === 0, "Mixed submission");
      parseAnswer(task, submissions.length as Stage, t.answer);
      submissions.push({ answer: t.answer, end: delivered.length });
      continue;
    }
    ensure(t.calls.length > 0, "Empty generation");
    for (const c of t.calls) {
      ensure(
        hash(c.deliveryHash) &&
          hash(c.callHash) &&
          !callIds.has(c.callHash) &&
          count(c.ms) &&
          c.bytes > 0 &&
          (c.name === "execute_js" || names.includes(c.name)),
        "Unexpected call",
      );
      callIds.add(c.callHash);
      if (c.failed) toolErrors++;
      for (const e of c.requests) {
        ensure(
          hash(e.requestHash) &&
            hash(e.responseHash) &&
            count(e.cost) &&
            count(e.ms) &&
            count(e.responseBytes),
          "Invalid request",
        );
        if (e.basis === "blocked") {
          ensure(e.cost === 0, "Priced block");
          blocked++;
          continue;
        }
        ensure(
          e.status === 200 &&
            (e.path === cfg.read || e.path === cfg.search) &&
            ["reported", "estimate"].includes(e.basis),
          "Unresolved request",
        );
        requests++;
        service += e.cost;
        if (e.basis === "estimate") estimated++;
        if (e.path === cfg.search) {
          searches++;
          if (!e.restricted) unrestricted++;
          else if (!submissions.length) restrictedOpening++;
        }
      }
      const cards = new Map<string, Receipt>();
      for (const w of c.cited) {
        ensure(
          hash(w.passageHash) && count(w.offset) && w.sources.every((s) => hash(s.hash)),
          "Lost evidence identity",
        );
        ensure(w.text === "" || !!support(task, w.key, w.text, true), "Unrecognized fragment");
        const f = r.verdict.fields.find((f) => f.key === w.key);
        if (f?.passageHash)
          ensure(
            f.passageHash === w.passageHash && f.deliveryHash === c.deliveryHash && f.ref === w.ref,
            "Wrong cited record",
          );
        if (f?.sourceHash)
          ensure(
            w.sources.some((s) => s.hash === f.sourceHash),
            "Wrong upstream record",
          );
        const key = {
          exa: "text",
          perplexity: "markdown",
          tavily: "raw_content",
          firecrawl: "markdown",
        }[p];
        const upstream = w.sources.flatMap((s) => s.spans.map((span) => ({ url: s.url, [key]: span })));
        const prior = cards.get(w.ref);
        // Two claims may legitimately use the very same passage. Use one
        // matching fragment per key, keeping distinct source spans separate.
        if (prior) {
          ensure(
            digest(prior.path) === digest(w.path) && prior.offset === w.offset && prior.url === w.url,
            "Conflicting witness",
          );
          if (w.text && !prior.text.includes(w.text)) prior.text += "\n[…]\n" + w.text;
          prior.upstream.push(...upstream);
        } else
          cards.set(w.ref, {
            ref: w.ref,
            url: w.url,
            path: w.path,
            offset: w.offset,
            text: w.text,
            upstream,
            callId: c.callHash,
            deliveryHash: c.deliveryHash,
          });
      }
      delivered.push([...cards.values()]);
    }
  }
  const g = grade(p, task, delivered, submissions);
  const policy = !requiresSearch(task) || (restrictedOpening > 0 && unrestricted === 0);
  ensure(
    digest(outcome({ ...g, policy, pass: g.pass && policy })) === digest(outcome(r.verdict)),
    "Published evidence differs from verdict",
  );
  const metrics = {
    turns: turns.length,
    actions: callIds.size,
    input,
    output,
    written,
    cached,
    reasoning,
    peakInput,
    searches,
    requests,
    restrictedOpening,
    unrestricted,
    blocked,
    toolErrors,
    estimated,
    inferenceNanoUSD: inference,
    serviceNanoUSD: service,
  };
  for (const [name, value] of Object.entries(metrics))
    ensure(r[name as keyof Report] === value, "Disputed metric " + name);
  if (review) {
    const checked = grade(p, task, delivered, submissions, true);
    return { ...r, verdict: { ...checked, policy, pass: checked.pass && policy } };
  }
  return r;
}

export function verifyArchive(a: Archive) {
  const { manifest, complete, packets } = a;
  const d = manifest.design;
  ensure(
    digest(d) === digest(schedule(d.label, d.mode, d.ps, d.tasks, d.round)) &&
      d.jobs.length === packets.length,
    "Invalid paired schedule",
  );
  ensure(
    manifest.lock === digest(readFileSync("package-lock.json", "utf8")) && manifest.ceiling <= firstCap,
    "Changed dependencies or ceiling",
  );
  const reports = packets.map((packet, i) => {
    const report = verifyPacket(packet);
    for (const [k, v] of Object.entries(d.jobs[i]))
      ensure(report[k as keyof Report] === v, "Mismatched pair or order");
    return report;
  });
  ensure(
    complete.hash === digest({ manifest, reports }) &&
      reports.reduce((s, r) => s + r.inferenceNanoUSD + r.serviceNanoUSD, 0) === complete.charge &&
      complete.charge <= manifest.ceiling,
    "Archive cost or header mismatch",
  );
  return reports;
}
export function publish(root: string, label: string) {
  const { manifest, complete, reports } = replay(root, label);
  const packets = reports.map((r) =>
    compact(read<{ trace: Trace }>(join(root, label, r.session + ".json")).trace),
  );
  const archive = { manifest, complete, packets };
  verifyArchive(archive);
  return archive;
}
type Index = { label: string; hash: string }[];
export function openArchives(dir = "evidence/terra") {
  const index = read<Index>(join(dir, "index.json"));
  const seen = new Set<string>(),
    labels = new Set<string>();
  ensure(index.length > 0, "Missing archives");
  return index.map((i) => {
    ensure(/^[a-zA-Z0-9_-]+$/.test(i.label) && !labels.has(i.label), "Unsafe or duplicated label");
    labels.add(i.label);
    const a = read<Archive>(join(dir, i.label + ".json"));
    ensure(i.hash === digest(a) && i.label === a.manifest.design.label, "Changed archive");
    for (const r of verifyArchive(a)) {
      ensure(!seen.has(r.traceHash), "Repeated assignment");
      seen.add(r.traceHash);
    }
    return a;
  });
}
if (import.meta.main) {
  const [op, root, dir, ...labels] = process.argv.slice(2);
  if (op === "export") {
    ensure(root && dir && labels.length, "Supply ledger root, new output directory and batch labels");
    const index = labels.map((label) => {
      const a = publish(root, label);
      save(join(dir, label + ".json"), a);
      return { label, hash: digest(a) };
    });
    save(join(dir, "index.json"), index);
  } else ensure(!op, "Unsupported operation");
  const batches = openArchives(dir);
  for (const a of batches)
    console.log(
      a.manifest.design.label,
      a.packets.length,
      "verified assignments",
      money(a.complete.charge),
    );
}
