import { appendFileSync, existsSync, mkdirSync, readFileSync, rmdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { ensure } from "./core.ts";

// All arithmetic in integer billionths of a US dollar. No credit assumptions.
export const USD = 1_000_000_000;
export const money = (n: number) => "$" + (n / USD).toFixed(6);
export const firstCap = 5 * USD,
  cumulativeCap = 25 * USD;
export const current = "gpt-5.4-mini-2026-03-17";
export const previous = "gpt-4.1-mini-2025-04-14";
export const rates = {
  [current]: { input: 750, cached: 75, output: 4500 },
  [previous]: { input: 400, cached: 100, output: 1600 },
};
export type Model = keyof typeof rates;
export type Usage = { input: number; cached: number; output: number };
export const limits = { turns: 24, calls: 24, input: 64_000, output: 12_000, ms: 180_000 };
export function inferenceCost(model: Model, u: Usage) {
  const rate = rates[model];
  ensure(
    rate &&
      [u.input, u.cached, u.output].every((n) => Number.isSafeInteger(n) && n >= 0) &&
      u.cached <= u.input,
    "Invalid model usage",
  );
  return (u.input - u.cached) * rate.input + u.cached * rate.cached + u.output * rate.output;
}
export const inferenceCap = (model: Model) => inferenceCost(model, { ...limits, cached: 0 });
export const searchCap = 7_000_000;
export const requestsPerTrial = 8;
export const liveCap = (model: Model) => inferenceCap(model) + requestsPerTrial * searchCap;
type Entry = {
  kind: "reserve" | "settle";
  date: string;
  batch: string;
  id: string;
  label: string;
  amount: number;
};
export type Bill = { label: string; amount: number; uncertain: boolean };

export function spend(root: string, batch?: string) {
  const file = join(root, "spend.jsonl");
  const rows: Entry[] = existsSync(file)
    ? readFileSync(file, "utf8")
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l))
    : [];
  const open = new Map<string, number>();
  let settled = 0;
  for (const row of rows) {
    if (batch !== undefined && batch !== row.batch) continue;
    ensure(Number.isSafeInteger(row.amount) && row.amount >= 0, "Bad ledger entry");
    if (row.kind === "reserve") {
      ensure(!open.has(row.id), "Repeated reservation");
      open.set(row.id, row.amount);
    } else {
      ensure(row.kind === "settle" && open.has(row.id), "Unmatched settlement");
      settled += row.amount;
      open.delete(row.id);
    }
  }
  const uncertain = [...open.values()].reduce((s, n) => s + n, 0);
  return { settled, uncertain, total: settled + uncertain };
}

// A durable entry precedes every potentially billable request. An interrupted
// process leaves the full reservation in the ledger. Only actual usage frees it.
export class Budget {
  readonly root: string;
  readonly batch: string;
  readonly ceiling: number;
  readonly bills: Bill[] = [];
  readonly lock: string;
  private closed = false;
  constructor(root: string, batch: string, ceiling: number, ledgerLimit = cumulativeCap) {
    ensure(ledgerLimit === cumulativeCap || ledgerLimit === 30 * USD, "Invalid cumulative ceiling");
    ensure(Number.isSafeInteger(ceiling) && ceiling > 0 && ceiling <= firstCap, "Batch exceeds $5");
    this.root = root;
    this.batch = batch;
    this.ceiling = ceiling;
    mkdirSync(root, { recursive: true, mode: 0o700 });
    this.lock = join(root, "active.lock");
    mkdirSync(this.lock);
    try {
      ensure(
        spend(root).total + ceiling <= ledgerLimit,
        "Cumulative $" + ledgerLimit / USD + " ceiling would be exceeded",
      );
    } catch (e) {
      this.close();
      throw e;
    }
  }
  close() {
    if (!this.closed) {
      rmdirSync(this.lock);
      this.closed = true;
    }
  }
  get total() {
    return this.bills.reduce((s, b) => s + b.amount, 0);
  }
  reserve(label: string, amount: number) {
    ensure(!this.closed && Number.isSafeInteger(amount) && amount > 0, "Invalid reservation");
    ensure(this.total + amount <= this.ceiling, "Batch reservation exhausted");
    const id = randomUUID();
    const write = (kind: Entry["kind"], amount: number) =>
      appendFileSync(
        join(this.root, "spend.jsonl"),
        JSON.stringify({ kind, date: new Date().toISOString(), batch: this.batch, id, label, amount }) +
          "\n",
        { mode: 0o600, flush: true },
      );
    write("reserve", amount);
    const bill = { label, amount, uncertain: true };
    this.bills.push(bill);
    return (actual: number) => {
      ensure(
        !this.closed && bill.uncertain && Number.isSafeInteger(actual) && actual >= 0,
        "Invalid settlement",
      );
      write("settle", actual);
      Object.assign(bill, { amount: actual, uncertain: false });
      ensure(actual <= amount, "Unexpected price above reservation. Stop.");
    };
  }
}
