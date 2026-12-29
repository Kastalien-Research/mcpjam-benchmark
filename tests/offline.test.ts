import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import {
  validate,
  tasks,
  protocol,
  providers,
  plan,
  createGoal,
  hash,
  save,
  read,
  root,
} from '../src/plan.ts'
import { score, blank, emptyMetrics, report, paired, summarize, setGrade } from '../src/score.ts'
import { api, stage, launch, collect, sanitize, inspect, type Request } from '../src/swarm.ts'
import { prepare, replay, rehearse } from '../src/replay.ts'
import { probe } from '../src/probe.ts'
const tmp = () => mkdtempSync(join(tmpdir(), 'hosted-check-'))
const cleanup = (dir: string) => rmSync(dir, { recursive: true, force: true })
const t = tasks[0]
function complete(task = t, id = 'a') {
  const r = blank(task, id)
  for (const c of task.checks)
    r.checks[c.id] = {
      correct: true,
      seen: true,
      supported: true,
      evidence: 'Example table row in reference 1',
    }
  r.answerSet = [...task.expectedSet]
  return r
}
const m = { ...emptyMetrics(), elapsedMs: 60000, modelUSD: 0.3, serviceUSD: 0.01 }
test('the roster pins native research endpoints and excludes monitoring and feedback selectors', async () => {
  const ids = ['exa', 'firecrawl', 'parallel', 'context', 'perplexity']
  assert.deepEqual(
    providers.map((p) => p.id),
    ids,
  )
  assert.deepEqual(Object.keys(read(root + 'configs/live.example.json').environments), ids)
  for (const row of [...plan(), ...plan('sample')])
    assert.deepEqual(row.order.toSorted(), ids.toSorted())
  const exa = providers.find((p) => p.id === 'exa')!
  assert.equal(exa.url, 'https://mcp.exa.ai/mcp')
  for (const url of [
    'https://mcp.exa.ai/mcp?tools=web_search_exa,web_fetch_exa',
    exa.url + '?token=fixture',
  ])
    await assert.rejects(() => probe({ ...exa, url }, async () => assert.fail('no network')), /endpoint/)
  const context = providers.find((p) => p.id === 'context')!
  assert.equal(context.url, 'https://mcp.context.dev/mcp?read_only=true')
  await assert.rejects(
    () =>
      probe({ ...context, url: 'https://mcp.context.dev/mcp' }, async () => assert.fail('no network')),
    /endpoint/,
  )
  const parallel = providers.find((p) => p.id === 'parallel')!
  assert.equal(
    parallel.url,
    'https://mcp.parallel.ai/mcp?tools=web_search,web_fetch,web_research,web_decisions,find_verticals,search_vertical,image_search',
  )
  for (const url of [
    'https://mcp.parallel.ai/mcp',
    'https://mcp.parallel.ai/mcp?tools=web_search,web_fetch',
    parallel.url + ',web_monitor_create',
    parallel.url + '&token=fixture',
    parallel.url + '#fragment',
    parallel.url.replace('https://', 'https://user@example.org@'),
    'https://api.perplexity.ai/mcp',
  ]) {
    const edited = { ...parallel, url }
    assert.throws(() =>
      validate(
        tasks,
        providers.map((p) => (p === parallel ? edited : p)),
      ),
    )
    await assert.rejects(() => probe(edited, async () => assert.fail('no network')), /endpoint/)
  }
})
test('20 distinct goals, ten in each track, five hosted servers, three samples', () => {
  validate()
  assert.equal(plan().length, 20)
  assert.equal(plan('sample').length, 3)
  for (const p of providers) assert.equal(plan().filter((r) => r.order[0] === p.id).length, 4)
  const copy = structuredClone(providers)
  copy[0].url = 'http://localhost:8000/mcp'
  assert.throws(() => validate(tasks, copy))
  const bad = structuredClone(tasks)
  bad[0].checks[0].sources = [99]
  assert.throws(() => validate(bad))
})
test('only goals reach simulated users, no answer keys', () => {
  for (const row of plan()) {
    const x = createGoal(
      row,
      'per',
      'sw',
      Object.fromEntries(providers.map((p) => [p.id, { environmentId: p.id }])),
    )
    assert.equal(x.environmentIds.length, 5)
    assert(x.goal.length <= 1000)
    assert(!JSON.stringify(x).includes(tasks.find((t) => t.id === row.id)!.answer))
    assert.deepEqual(
      Object.keys(x).sort(),
      [
        'name',
        'goal',
        'environmentIds',
        'iterations',
        'maxTurns',
        'personaId',
        'swarmId',
        'judge',
      ].sort(),
    )
  }
})
test('every case accepts supported variants and rejects any missed critical requirement', () => {
  for (const task of tasks) {
    const r = complete(task)
    assert(score(task, 'exa', r, m).onTime)
    for (const c of task.checks.filter((c) => c.critical)) {
      const near = structuredClone(r)
      near.checks[c.id].correct = false
      assert(!score(task, 'exa', near, m).supported)
      const guess = structuredClone(r)
      guess.checks[c.id].supported = false
      assert(score(task, 'exa', guess, m).correct && !score(task, 'exa', guess, m).supported)
    }
    const alt = structuredClone(r)
    Object.values(alt.checks).forEach((c) => (c.evidence = 'Equivalent source and column 2'))
    assert(score(task, 'exa', alt, m).supported)
  }
})
test('the same supported answer earns the same score across native research and individual page reads', () => {
  for (const task of tasks) {
    const synthesis = complete(task)
    for (const c of Object.values(synthesis.checks)) c.seen = false
    for (const p of providers) {
      const one = score(task, p.id, synthesis, { ...m, calls: 1 })
      const many = score(task, p.id, complete(task), { ...m, calls: 5 })
      assert.equal(one.seenFraction, 0)
      assert.equal(many.seenFraction, 1)
      assert(one.supported && many.supported && one.onTime && many.onTime)
      assert.equal(one.coverage, many.coverage)
    }
    synthesis.checks[task.checks.find((c) => c.critical)!.id].supported = false
    assert(!score(task, 'perplexity', synthesis, { ...m, calls: 1 }).supported)
  }
})
test('support needs evidence, no inferred grades, nonnegative metrics', () => {
  const r = complete()
  r.checks.c1.evidence = ''
  assert.throws(() => score(t, 'exa', r, m))
  assert.throws(() => score(t, 'exa', blank(t, 'x'), m))
  assert.throws(() => score(t, 'exa', complete(), { ...m, calls: -1 }))
  assert.equal(score(t, 'exa', complete(), { ...m, elapsedMs: 60001 }).onTime, false)
  assert.equal(score(t, 'exa', complete(), { ...m, elapsedMs: null }).onTime, null)
})
test('set precision, recall, F1 and strict completion', () => {
  assert.deepEqual(setGrade(['a', 'b', 'c'], ['B', 'a ', 'a']), {
    precision: 1,
    recall: 2 / 3,
    f1: 0.8,
    exact: false,
  })
  assert.equal(setGrade(['a'], []).f1, 0)
  const q = tasks.find((x) => x.expectedSet.length)!
  const r = complete(q)
  r.answerSet.push('spurious')
  assert(!score(q, 'exa', r, m).correct)
})
test('unknown cost stays unknown, timeouts cost money, blocked sessions are separate', () => {
  const pass = score(t, 'exa', complete(), m)
  const failure = (status: string) =>
    score(t, 'exa', { ...blank(t, 'y', status), notes: 'explanation' }, m)
  const result = summarize([pass, failure('blocked'), failure('timeout'), failure('ungraded')])
  assert.equal(result.validStarts, 2)
  assert.equal(result.byDeadline, 0.5)
  assert.equal(result.usdPerSupported, 0.62)
  assert.equal(summarize([pass, { ...failure('timeout'), cost: null }]).usdPerSupported, null)
  assert.equal(summarize([{ ...pass, onTime: null }]).byDeadline, null)
  assert.throws(() => report([pass, pass], 'synthetic', 2))
})
test('pair on task identities, never on list order', () => {
  const r = score(t, 'exa', complete(), m)
  const a = [r, { ...r, task: 'M01', onTime: false }, { ...r, task: 'M02', onTime: null }]
  const b = [
    { ...r, task: 'M02' },
    { ...r, task: 'M01' },
    { ...r, onTime: false },
  ]
  const p = paired(a, b)
  assert.equal(p.n, 2)
  assert.equal(p.win, 1)
  assert.equal(p.loss, 1)
  assert.equal(p.meanDifference, 0)
  assert.deepEqual(p, paired(a, b))
})
test('invalid token fails before network and saved logs scrub credential fields', () => {
  assert.throws(() => api(''))
  const s = JSON.stringify(
    sanitize({
      headers: { key: 'value' },
      other: 'Bearer test-value',
      url: 'https://example.org/?apiKey=fake',
      apiKey: 'another',
      detail: 'pplx-1234567890abcdef par-1234567890abcdef old_auth_token=example-secret',
    }),
  )
  assert(!/value|fake|another|1234567890|example-secret/.test(s))
})
test('Perplexity smoke uses native search only and anonymous rejection stops at initialize', async () => {
  const p = providers.find((entry) => entry.id === 'perplexity')!
  assert.equal(p.url, 'https://api.perplexity.ai/mcp')
  const denied = await probe(p, async () => new Response(null, { status: 401 }), true)
  assert.deepEqual(denied, { provider: 'perplexity', stage: 'initialize', status: 'HTTP 401' })
  const result = await probe(
    p,
    async (url, init) => {
      assert.equal(url, p.url)
      assert(!new Headers(init!.headers).has('authorization'))
      const { id, method, params } = JSON.parse(String(init!.body))
      if (!id) return new Response(null, { status: 202 })
      if (method === 'initialize')
        return Response.json({ id, result: { protocolVersion: '2025-11-25' } })
      if (method === 'tools/list')
        return Response.json({ id, result: { tools: [{ name: 'perplexity_search' }] } })
      assert.equal(method, 'tools/call')
      assert.equal(params.name, 'perplexity_search')
      assert.equal(params.arguments.query, 'W3C CSS Grid Layout specification')
      return Response.json({ id, result: { content: [{ text: 'https://www.w3.org/' }] } })
    },
    true,
  )
  assert.equal(result.containsW3C, true)
})
test('diagnostic discovery never calls tools by default', async () => {
  const methods: string[] = []
  const send = async (url: any, options: any) => {
    const { id, method } = JSON.parse(options.body)
    methods.push(method)
    assert(!options.headers.authorization)
    if (!id) return new Response(null, { status: 202 })
    const result = id === 1 ? { protocolVersion: '2025-11-25' } : { tools: [{ name: 'search' }] }
    return new Response('data: ' + JSON.stringify({ id, result }) + '\n\n', {
      headers: { 'content-type': 'text/event-stream' },
    })
  }
  const got = await probe(providers[0], send as any)
  assert.equal(got.status, 'discovered')
  assert.deepEqual(methods, ['initialize', 'notifications/initialized', 'tools/list'])
})
test('100 synthetic rows, separate labels and per-server reports', () => {
  const dir = tmp()
  try {
    const summary = rehearse(dir)
    assert.equal(summary.recorded, 100)
    assert.equal(summary.source, 'synthetic')
    assert.equal(summary.rows.filter((r) => r.onTime).length, 20)
    for (let i = 1; i <= 5; i++) assert(existsSync(dir + '/example-' + i + '.html'))
  } finally {
    cleanup(dir)
  }
})
