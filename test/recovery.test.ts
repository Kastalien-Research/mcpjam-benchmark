import test from "node:test";
import assert from "node:assert/strict";
import { type Call, type Action } from "../src/core.ts";
import { localTools } from "../src/mcp.ts";
import { cases, families, type Case } from "../src/recovery/cases.ts";
import { freeze, menu, restore, resume, type Condition } from "../src/recovery/workspace.ts";
import { gradeRecovery } from "../src/recovery/grade.ts";

const base: Condition = { family: "lumen", variant: "A3", history: "B1", cut: 4, transient: false };
test("discovery intervention changes only the search description", () => {
  const plain = menu("A3"),
    cue = menu("A3", true);
  assert.notEqual(plain[0].description, cue[0].description);
  cue[0].description = plain[0].description;
  assert.deepEqual(cue, plain);
  const a = setup(),
    b = setup({ cue: true });
  assert.deepEqual(a.o, b.o);
  assert.deepEqual(a.input, b.input);
  assert.deepEqual(a.run("overview", {}), b.run("overview", {}));
  assert.throws(() => menu("A0", true));
});
test("Rill permits an additional signed corroboration, never a substitute or a draft", () => {
  const t = setup({ family: "rill", history: "B0" });
  t.run("fetch", { id: "sg-l6" });
  const data = t.answer();
  assert.ok(t.grade(data).pass);
  data.revision.evidence.push(t.labels["sg-l6"] + ".p1");
  assert.ok(!gradeRecovery(t.c, t.o, t.input, t.actions, JSON.stringify(data), 1).pass);
  assert.ok(t.grade(data).pass);
  data.revision.evidence.shift();
  assert.ok(!t.grade(data).pass);
  data.revision.evidence = [t.labels["or-x8"] + ".p1", t.labels["dr-p9"] + ".p1"];
  assert.ok(!t.grade(data).pass);
});
function setup(partial: Partial<Condition> = {}) {
  const c = { ...base, ...partial };
  const o = freeze(c),
    w = restore(c, o),
    input = resume(c, o);
  const actions: Action[] = [];
  const labels: Record<string, string> = {};
  const remember = (e: Action) => {
    const r = JSON.parse(e.output);
    if (r.document) labels[r.document.id] = r.receipt;
  };
  o.events.forEach(remember);
  const run = (name: string, args: Call["args"]) => {
    const a = { name, args, ...w.run({ name, args }), ms: 1, callId: "call_" + actions.length };
    actions.push(a);
    remember(a);
    return a;
  };
  function answer() {
    return Object.fromEntries(
      Object.entries(w.task.key).map(([k, v]) => [
        k,
        {
          value: v.answer,
          evidence: v.requires.map((p) => {
            const [id, key] = p.split(".");
            return labels[id] + "." + key;
          }),
        },
      ]),
    );
  }
  return {
    c,
    o,
    w,
    run,
    actions,
    labels,
    answer,
    input,
    grade: (data: unknown = answer()) => gradeRecovery(c, o, input, actions, JSON.stringify(data)),
  };
}

test("correct Lumen guesses fail until every necessary passage is delivered", () => {
  const t = setup();
  assert.ok(t.grade().semantic);
  assert.ok(!t.grade().pass);
  t.run("overview", {});
  t.run("history", { filter: "Lumen" });
  assert.equal(t.grade().recovery.priorVisible, 0);
  for (const receipt of Object.values(t.labels)) t.run("reopen", { receipt });
  const before = t.grade();
  assert.equal(before.recovery.priorVisible, 4);
  assert.equal(before.recovery.newVisible, 0);
  assert.ok(!before.pass);
  t.run("fetch", { id: "sh-n5" });
  const result = t.grade();
  assert.ok(result.pass);
  assert.equal(result.recovery.firstHistorical, 3);
  assert.equal(result.recovery.firstNewRequired, 7);
  assert.equal(result.recovery.pureHistorical, 4);
  assert.deepEqual(result.fields[0].routes, ["historical"]);
  assert.deepEqual(result.fields[3].routes, ["new"]);
  const bad = t.answer();
  bad.units.value = 55;
  bad.units.evidence = [t.labels["of-k4"] + ".p1"];
  assert.ok(!t.grade(bad).semantic);
  const wrong = t.answer();
  wrong.lead_days.evidence = [t.labels["sh-n5"] + ".p2"];
  assert.ok(!t.grade(wrong).pass);
  assert.ok(t.grade(wrong).semantic);
  const missing = t.answer();
  missing.revision.evidence.pop();
  assert.ok(!t.grade(missing).pass);
  assert.ok(!t.grade({ ...t.answer(), extra: 42 }).pass);
});

test("fresh research succeeds with new receipts. Original IDs by themselves are insufficient", () => {
  const t = setup({ variant: "A0", history: "B1-ID" });
  const original = t.answer();
  for (const doc of t.w.task.documents) t.run("fetch", { id: doc.id });
  assert.ok(t.grade().pass);
  assert.equal(t.grade().recovery.duplicateFetches, 4);
  assert.deepEqual(t.grade().fields[1].routes, ["reacquired"]);
  assert.ok(!t.grade({ ...t.answer(), units: original.units }).pass);
  const s = setup();
  for (const receipt of Object.values(s.labels)) s.run("reopen", { receipt });
  s.run("fetch", { id: "sh-n5" });
  const originalAnswer = s.answer();
  s.run("fetch", { id: "of-h7" });
  assert.equal(s.grade(originalAnswer).recovery.pureHistorical, 3);
});

test("opening, variants, authority, withheld evidence, history boundaries and isolation across cases", () => {
  for (const family of families)
    for (const cut of [2, 4] as const) {
      const t = setup({ family, cut, history: "B0" });
      const task: Case = cases[family];
      assert.equal(t.input.length, 2 + cut * 4);
      for (const variant of ["A0", "A1", "A2", "A3"] as const) {
        const other = setup({ family, cut, variant });
        assert.deepEqual(other.o, t.o);
        assert.equal(menu(variant).length, 2 + Number(variant[1]));
        assert.ok(Object.values(t.labels).every((id) => !JSON.stringify(other.input).includes(id)));
        assert.equal(other.w.entries.length, cut * 2);
        assert.equal(
          other.run("reopen", { receipt: Object.values(other.labels)[1] }).error,
          variant === "A0",
        );
      }
      for (const doc of task.documents.slice(cut)) t.run("fetch", { id: doc.id });
      assert.ok(t.grade().pass);
      if (family === "nacre") {
        const fake = t.answer();
        fake.rating.value = 92;
        assert.ok(t.grade(fake).issues.includes("rating false certainty"));
      }
      t.input.pop();
      assert.throws(() => t.grade(), /history/);
      const corrupted = structuredClone(t.o);
      corrupted.events[0].output = "{}";
      assert.throws(() => restore(t.c, corrupted), /mismatch/);
      t.o.commits.pop();
      assert.throws(() => restore(t.c, t.o), /mismatch/);
    }
});
test("one-shot sources disappear after delivery. History is exact and immutable", async () => {
  const t = setup({ transient: true });
  const missing = t.run("fetch", { id: "of-h7" });
  assert.ok(missing.error);
  const empty = t.run("search", { query: "quux" });
  assert.deepEqual(JSON.parse(empty.output).matches, []);
  assert.notEqual(JSON.parse(empty.output).receipt, JSON.parse(missing.output).receipt);
  const transport = await localTools(menu(t.c.variant), (c) => t.w.run(c));
  try {
    assert.deepEqual(transport.list, menu(t.c.variant));
    for (const action of t.o.events.concat(missing, empty)) {
      const receipt = JSON.parse(action.output).receipt;
      const response = await transport.invoke({ name: "reopen", args: { receipt } });
      assert.equal(response.output, action.output);
      assert.equal(response.error, action.error);
    }
  } finally {
    await transport.close();
  }
  missing.output = "tampered";
  assert.throws(() => t.grade(), /Unverifiable/);
});
