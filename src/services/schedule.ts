import { type FreshTask } from "../passages/fresh.ts";
import { design } from "./study.ts";

const first: FreshTask[] = [
  "node22",
  "prices",
  "python39",
  "sqlite43",
  "employment",
  "node24",
  "sqlite49",
  "python312",
];
const seed = "measured-1";
const control = (r: number) => design("ma-control-" + r, "measured-control", r, seed);
const fresh = (r: number) =>
  first.map((task) => design("ma-" + task + "-" + r, "fresh-" + task, r, seed));
export const schedule = [
  design("ma-pilot", "measured-pilot", 1, seed),
  control(1),
  ...fresh(1),
  control(2),
  ...fresh(2),
  control(3),
];
if (import.meta.main) {
  for (const d of schedule) console.log(d.label, d.suite, d.round, d.seed, d.cap / 1e9);
}
