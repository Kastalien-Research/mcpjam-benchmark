import assert from 'node:assert/strict'
import { protocol, providers, present, type Task } from './plan.ts'

export const statuses = ['completed', 'timeout', 'unsupported', 'error', 'blocked', 'ungraded']
export type Review = {
  id: string
  status: string
  abstained: boolean
  materialError: boolean
  answerSet: string[]
  notes: string
  checks: Record<
    string,
    { correct: boolean | null; supported: boolean | null; seen: boolean | null; evidence: string }
  >
}
export type Metrics = {
  elapsedMs: number | null
  inputTokens: number | null
  outputTokens: number | null
  calls: number | null
  firstSuccessMs: number | null
  toolErrors: number | null
  modelUSD: number | null
  serviceUSD: number | null
}
export const emptyMetrics = (): Metrics => ({
  elapsedMs: null,
  inputTokens: null,
  outputTokens: null,
  calls: null,
  firstSuccessMs: null,
  toolErrors: null,
  modelUSD: null,
  serviceUSD: null,
})
export function blank(t: Task, id: string, status = 'completed'): Review {
  return {
    id,
    status,
    abstained: false,
    materialError: false,
    answerSet: [],
    notes: '',
    checks: Object.fromEntries(
      t.checks.map((c) => [c.id, { correct: null, supported: null, seen: null, evidence: '' }]),
    ),
  }
}
function canonical(a: string[]) {
  return new Set(
    a.map((x) => x.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')).filter(Boolean),
  )
}
export function setGrade(gold: string[], response: string[]) {
  assert(gold.length > 0)
  const a = canonical(gold),
    b = canonical(response),
    hits = [...a].filter((x) => b.has(x)).length
  return {
    precision: b.size ? hits / b.size : 0,
    recall: hits / a.size,
    f1: (2 * hits) / (a.size + b.size),
    exact: hits === a.size && a.size === b.size,
  }
}
function avg(xs: number[]) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null
}
function median(xs: number[]) {
  const s = xs.toSorted((a, b) => a - b)
  return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null
}
export function score(t: Task, provider: string, r: Review, m: Metrics) {
  assert(statuses.includes(r.status) && present(r.id), 'Bad review')
  assert(
    providers.some((p) => p.id === provider),
    'Unknown provider',
  )
  assert(
    typeof r.abstained === 'boolean' &&
      typeof r.materialError === 'boolean' &&
      Array.isArray(r.answerSet) &&
      r.answerSet.every(present),
  )
  const completed = r.status === 'completed'
  if (!completed || r.materialError) assert(present(r.notes), 'Explain failure or exclusion')
  for (const k of Object.keys(emptyMetrics()) as (keyof Metrics)[]) {
    const v = m[k]
    assert(
      v === null || (Number.isFinite(v) && v >= 0 && (k.endsWith('USD') || Number.isSafeInteger(v))),
      k + ' invalid',
    )
  }
  assert.deepEqual(Object.keys(r.checks).sort(), t.checks.map((c) => c.id).sort(), 'Rubric mismatch')
  for (const c of Object.values(r.checks)) {
    for (const k of ['correct', 'supported', 'seen'] as const)
      assert(
        typeof c[k] === 'boolean' || (!completed && c[k] === null),
        'Unresolved ' + k + ' in ' + r.id,
      )
    if (c.supported) assert(present(c.evidence), 'Missing citation pointer')
  }
  const set = t.expectedSet.length && completed ? setGrade(t.expectedSet, r.answerSet) : null
  const required = t.checks.filter((c) => c.critical).map((c) => r.checks[c.id])
  const correct =
    completed &&
    !r.abstained &&
    !r.materialError &&
    required.every((c) => c.correct) &&
    (!set || set.exact)
  const supported = correct && required.every((c) => c.supported)
  const deadline = protocol.tracks[t.track].seconds * 1000
  const eligible = !['blocked', 'ungraded'].includes(r.status)
  const timed = eligible && (!supported || m.elapsedMs !== null)
  const values = Object.values(r.checks)
  const partial = (fn: (c: (typeof values)[number]) => boolean | null) =>
    completed ? values.filter(fn).length / values.length : null
  // Neither a correct guess nor a citation on its own proves that retrieval caused an answer.
  return {
    id: r.id,
    task: t.id,
    provider,
    track: t.track,
    status: r.status,
    eligible,
    correct,
    supported,
    onTime: timed ? supported && m.elapsedMs !== null && m.elapsedMs <= deadline : null,
    abstained: completed && r.abstained,
    wrong: completed && !r.abstained && !correct,
    materialError: completed && r.materialError,
    correctFraction: partial((c) => c.correct),
    supportFraction: partial((c) => c.supported),
    seenFraction: partial((c) => c.seen),
    coverage: partial((c) => c.correct && c.supported),
    set,
    ...m,
    cost: m.modelUSD === null || m.serviceUSD === null ? null : m.modelUSD + m.serviceUSD,
  }
}
export type Row = ReturnType<typeof score>
function known(ns: (number | null)[]) {
  return ns.filter((x): x is number => x !== null)
}
export function summarize(rows: Row[]) {
  const starts = rows.filter((r) => r.eligible)
  const has = starts.length > 0
  const passes = starts.filter((r) => r.supported)
  const timed = starts.filter((r) => r.onTime !== null)
  const missing = starts.length - timed.length
  const completed = starts.filter((r) => r.status === 'completed')
  const costs = known(starts.map((r) => r.cost))
  const total = has && costs.length === starts.length ? costs.reduce((a, b) => a + b, 0) : null
  const resultCount = timed.filter((r) => r.onTime).length
  return {
    recorded: rows.length,
    validStarts: starts.length,
    counts: Object.fromEntries(statuses.map((s) => [s, rows.filter((r) => r.status === s).length])),
    deadlineHits: resultCount,
    missingTimeForSuccess: missing,
    byDeadline: has && !missing ? resultCount / starts.length : null,
    correct: starts.filter((r) => r.correct).length,
    supported: passes.length,
    wrong: starts.filter((r) => r.wrong).length,
    abstained: starts.filter((r) => r.abstained).length,
    meanCoverageCompleted: avg(known(completed.map((r) => r.coverage))),
    meanSetF1Completed: avg(known(completed.map((r) => r.set?.f1 ?? null))),
    setTasksCompleted: completed.filter((r) => r.set).length,
    exactSets: completed.filter((r) => r.set?.exact).length,
    totalUSD: total,
    costKnown: costs.length,
    usdPerSupported: total !== null && passes.length ? total / passes.length : null,
    metrics: Object.fromEntries(
      (
        ['elapsedMs', 'inputTokens', 'outputTokens', 'calls', 'firstSuccessMs', 'toolErrors'] as const
      ).map((k) => {
        const d = known(starts.map((r) => r[k]))
        return [k, { n: d.length, median: median(d) }]
      }),
    ),
  }
}
export function paired(left: Row[], right: Row[]) {
  const map = new Map(right.map((r) => [r.task, r.onTime]))
  const diffs = left.flatMap((r) =>
    r.onTime == null || map.get(r.task) == null ? [] : [Number(r.onTime) - Number(map.get(r.task))],
  )
  const n = diffs.length
  let state = 54743
  function rand() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const draws =
    n < 2
      ? []
      : Array.from({ length: 10000 }, () => {
          let s = 0
          for (let i = 0; i < n; i++) s += diffs[Math.floor(rand() * n)]
          return s / n
        }).sort((a, b) => a - b)
  return {
    n,
    win: diffs.filter((x) => x === 1).length,
    loss: diffs.filter((x) => x === -1).length,
    tie: diffs.filter((x) => x === 0).length,
    meanDifference: avg(diffs),
    interval95: n < 2 ? null : [draws[249], draws[9749]],
  }
}
export function report(rows: Row[], source: string, expected: number) {
  assert(
    new Set(rows.map((r) => r.task + '|' + r.provider)).size === rows.length,
    'Duplicate attempt, keep each batch separate',
  )
  const tracks: any = {}
  for (const track of ['quick', 'research']) {
    const ids = providers.map((p) => p.id)
    const by = (id: string) => rows.filter((r) => r.track === track && r.provider === id)
    const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => ({ a, b, ...paired(by(a), by(b)) })))
    tracks[track] = { byProvider: Object.fromEntries(ids.map((k) => [k, summarize(by(k))])), pairs }
  }
  return { source, expected, recorded: rows.length, missing: expected - rows.length, tracks, rows }
}
