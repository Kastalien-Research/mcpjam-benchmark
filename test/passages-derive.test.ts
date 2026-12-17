import test from "node:test";
import assert from "node:assert/strict";
import { derive } from "../src/passages/derive.ts";
import { jobCase, names } from "../src/passages/tasks.ts";

test("operations match the briefs, even when observations differ from the study pages", () => {
  assert.equal(derive("ballot", { sep_cut: "25", dissent_cut: "500", nov_cut: "75" }), "100");
  assert.equal(derive("gap", { september: "4.9", november: "4.6", october: "6.4" }), "-0.3");
  assert.equal(derive("vintage", { advance: "-2.8", second: "0.1", third: "-1.0" }), "1.8");
  assert.equal(derive("revision", { june_initial: "-5730", june_revised: "800" }), "6530");
  assert.equal(derive("runtime", { october_status: "LTS", status: "Current" }), "22.10.0");
  assert.equal(derive("repair", { shipped: "2024-02-28", fixed_on: "2024-03-01" }), "2");
  assert.equal(derive("twins", { ten_date: "2026-06-03", eleven_date: "2025-06-03" }), "different");
  assert.equal(
    derive("registry", { date_a: "2024-09-30", date_b: "2024-10-01", date_c: "2024-09-29" }),
    "3.46.0,3.47.0",
  );
  for (const task of names) {
    const t = jobCase(task);
    const fields = { ...t.opening.facts, ...t.followup.facts };
    const values = Object.fromEntries(Object.entries(fields).map(([k, r]) => [k, r.value]));
    assert.equal(derive(task, values), t.decision);
    assert.equal(derive(task, {}), undefined);
  }
});
test("no silent coercion of unknowns, invalid dates or an absent comparison operand", () => {
  assert.equal(derive("ballot", { sep_cut: null, nov_cut: "25" }), undefined);
  assert.equal(derive("repair", { shipped: "2025-02-29", fixed_on: "2025-03-02" }), undefined);
  assert.equal(derive("registry", { date_a: "2024-08-01", date_b: "2024-08-02" }), undefined);
  assert.equal(derive("gap", { september: "", november: "4.6" }), undefined);
  assert.equal(derive("revision", { june_initial: 100, june_revised: 300 }), undefined);
  assert.equal(derive("runtime", { status: "LTS" }), undefined);
});
