import { ensure, record } from "../core.ts";
import { matchingText } from "./grade.ts";
import { findWitness, grade, type Packet, type Evidence } from "./grade.ts";
import { parse, type View } from "./trial.ts";
import type { Job } from "./plan.ts";

// Sensitivity only. Use the public field name and the shape of the original
// submission to recognize a single claim. Do not consult the answer key.
export function opening(packet: Packet) {
  const first = packet.stages[0],
    names = Object.keys(first.claims);
  const data = parse(first.answer),
    keys = Object.keys(data);
  if (names.length !== 1 || Object.hasOwn(data, names[0])) return;
  const candidate = keys.length === 1 ? data[keys[0]] : data;
  if (!record(candidate)) return;
  const fields = Object.keys(candidate).sort();
  if (
    !(fields.length === 2 && fields[0] === "ref" && fields[1] === "value") &&
    !(fields.length === 3 && fields[0] === "quote" && fields[1] === "url" && fields[2] === "value")
  )
    return;
  return { name: names[0], candidate };
}
export type Alternative = Pick<Evidence, "selected" | "copied">;
export function witnessForOpening(packet: Packet, views: View[], job?: Job): Alternative | undefined {
  const normalize = matchingText(job);
  const alt = opening(packet);
  if (!alt) return;
  const c = alt.candidate,
    observations = views.slice(0, packet.stages[0].end);
  const selected = observations.flatMap((v) => v.rows).find((r) => r.id === c.ref);
  const copied =
    typeof c.url === "string" && typeof c.quote === "string"
      ? findWitness(observations, c.url, normalize(c.quote), normalize)
      : undefined;
  return { selected, copied };
}
export function rewrapped(job: Job, label: string, packet: Packet, receipt: Alternative | undefined) {
  const alt = opening(packet);
  ensure(!!receipt === !!alt, "Missing or unexpected opening sensitivity");
  if (!alt || !receipt) return;
  ensure(
    Object.keys(receipt).every((k) => k === "selected" || k === "copied"),
    "Unexpected opening evidence",
  );
  const clone = structuredClone(packet);
  clone.stages[0].answer = JSON.stringify({ [alt.name]: alt.candidate });
  Object.assign(clone.stages[0].claims[alt.name], receipt);
  return grade(job, label, clone);
}
