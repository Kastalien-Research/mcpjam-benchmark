import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { readFileSync, writeFileSync } from "node:fs";

export function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export const bytes = (s: string) => Buffer.byteLength(s, "utf8");
export const now = () => performance.now();
export const elapsed = (start: number) => Math.round(now() - start);
export const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const record = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v);
export const read = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8"));
export const save = (file: string, data: unknown) =>
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n", { flag: "wx", mode: 0o600 });

export type Args = Record<string, unknown>;
export type Tool = { name: string; description: string; parameters: Args };
export type Call = { name: string; args: Args };
export type Delivery = Call & { output: string; error: boolean; ms: number };
export type Action = Delivery & { callId: string };
export type Answer = { text: string; turn: number };
export type Input =
  | { role: "user" | "assistant"; content: string }
  | { type: "function_call"; name: string; call_id: string; arguments: string }
  | { type: "function_call_output"; call_id: string; output: string };

export type Tools = {
  list: Tool[];
  invoke: (call: Call) => Promise<{ output: string; error: boolean }>;
  close: () => Promise<void>;
};
export type TraceStep =
  | { kind: "call"; action: Action }
  | { kind: "answer"; answer: Answer }
  | { kind: "followup"; prompt: string };

export type Verdict = {
  pass: boolean;
  semantic: boolean;
  issues: string[];
  fields: { name: string; correct: boolean; supported: boolean; routes: string[] }[];
};

export function failed(reason: string): Verdict {
  return { pass: false, semantic: false, issues: [reason], fields: [] };
}
export function tool(
  name: string,
  description: string,
  properties: Args,
  required = Object.keys(properties),
): Tool {
  return {
    name,
    description,
    parameters: { type: "object", properties, required, additionalProperties: false },
  };
}
export const stringParam = (description: string) => ({ type: "string", description });

// Deterministic permutation for interleaving. Never expose the seed to the model.
export function shuffled<T>(items: T[], seed: string): T[] {
  return items
    .map((item, i) => ({ item, key: digest([seed, i]) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map((x) => x.item);
}
export function pair(action: Action): Input[] {
  return [
    {
      type: "function_call",
      name: action.name,
      call_id: action.callId,
      arguments: JSON.stringify(action.args),
    },
    { type: "function_call_output", call_id: action.callId, output: action.output },
  ];
}
