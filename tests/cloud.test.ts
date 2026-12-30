import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { simulation, fixtureKey, toolsFor } from './mock.ts'
import { connect, inspect, stage, launch, collect, type Request } from '../src/swarm.ts'
import { prepare, replay } from '../src/replay.ts'
import { read, save, tasks, providers, plan, protocol } from '../src/plan.ts'
import { blank } from '../src/score.ts'

test('connect creates once and verifies the saved server and paged tools without calling them', async () => {
  for (const { id, url: expectedURL } of providers) {
    const names = toolsFor(id)
    const path = '/projects/project1/servers'
    let loads = 0,
      writes = 0,
      reads = 0,
      server: any
    const load = (selected: string) => {
      assert.equal(selected, id)
      loads++
      return fixtureKey(id)
    }
    const request: Request = async (url, body: any, _, method) => {
      if (url === '/projects') return { items: [{ id: 'project1', visibility: 'private' }] }
      if (url === path + '/s1' && method === 'PATCH') {
        assert.deepEqual(Object.keys(body).sort(), ['hasBearerToken', 'headers'])
        assert.deepEqual(
          body.headers,
          id === 'exa' ? { 'x-api-key': 'rotated' } : { Authorization: 'Bearer rotated' },
        )
        server.updatedAt++
        writes++
        return server
      }
      if (url === path && !body) return { items: server ? [server] : [] }
      if (url === path) {
        writes++
        assert.deepEqual(
          body.headers,
          id === 'exa' ? { 'x-api-key': 'fixture-exa' } : { Authorization: 'Bearer fixture-' + id },
        )
        assert.equal(body.hasBearerToken, id !== 'exa')
        assert.equal(body.useOAuth, false)
        assert.equal(body.url, expectedURL)
        server = { ...body, headers: undefined, id: 's1', projectId: 'project1', updatedAt: 1 }
        return { id: server.id, updatedAt: server.updatedAt }
      }
      if (url === path + '/s1' && !body) {
        reads++
        return server
      }
      assert.equal(url, path + '/s1/tools')
      return body.cursor === 'more'
        ? { items: names.slice(1).map((name) => ({ name })) }
        : { items: [{ name: names[0] }], nextCursor: 'more' }
    }
    const first = await connect('project1', id, request, load)
    const connection = { version: fixtureKey(id).version, serverId: 's1', updatedAt: 1 }
    assert.deepEqual(first, {
      provider: id,
      serverId: 's1',
      created: true,
      tools: names.toSorted(),
      connection,
    })
    assert(!JSON.stringify(first).includes('fixture-'))
    assert.deepEqual(await connect('project1', id, request, load), {
      ...first,
      created: false,
      connection: undefined,
    })
    assert.deepEqual({ loads, writes, reads }, { loads: 1, writes: 1, reads: 2 })
    const rotated = await connect(
      'project1',
      id,
      request,
      () => ({ key: 'rotated', version: 'v2' }),
      true,
    )
    assert.deepEqual(rotated.connection, { ...connection, version: 'v2', updatedAt: 2 })
    assert.equal(reads, 4)
    server.url = 'https://unexpected.example/'
    await assert.rejects(() => connect('project1', id, request, load), /saved server/)
    await assert.rejects(() => connect('project1', id, request, load, true), /saved server/)
    assert.equal(writes, 2)
    assert.equal(loads, 1)
  }
})

test('connect rejects invalid destinations and collisions without resolving provider keys', async () => {
  const forbid = () => assert.fail('unexpected credential access or network call')
  await assert.rejects(() => connect('project1', 'other', forbid, forbid), /Choose/)
  await assert.rejects(() => connect('', 'parallel', forbid, forbid), /identifier/)
  const matches = async () => ({
    items: [{ name: 'Web search - Parallel' }, { name: 'Web search - Parallel' }],
  })
  await assert.rejects(() => connect('project1', 'parallel', matches, forbid), /Multiple/)
})

test('a public project or an unmatched connection cannot receive provider keys', async () => {
  const request: Request = async (path, body) => {
    assert(!body)
    if (path === '/projects') return { items: [{ id: 'project1', visibility: 'public' }] }
    return { items: [] }
  }
  const forbid = () => assert.fail('unexpected credential access')
  await assert.rejects(() => connect('project1', 'exa', request, forbid), /private/)
  await assert.rejects(() => connect('project1', 'exa', request, forbid, true), /No saved/)
})

test('a changed provider version or server stops staging and launch before writes', async () => {
  const dir = mkdtempSync(tmpdir() + '/hosted-')
  try {
    const { cfg, request, keys } = simulation()
    const refreshed = (id: string) =>
      id === 'context' ? { ...fixtureKey(id), version: 'updated' } : fixtureKey(id)
    const exa = cfg.environments.exa
    await assert.rejects(() => stage(cfg, request, dir, refreshed), /version changed for context/)
    const original = exa.connection
    delete exa.connection
    await assert.rejects(() => stage(cfg, request, dir, fixtureKey), /Missing Secret Manager/)
    exa.connection = { ...original, updatedAt: 2 }
    await assert.rejects(() => stage(cfg, request, dir, fixtureKey), /Saved connection changed/)
    exa.connection = { ...original, serverId: 'wrong' }
    await assert.rejects(() => stage(cfg, request, dir, fixtureKey), /Saved connection changed/)
    exa.connection = original
    assert.equal(keys.size, 0)
    const calls: string[] = []
    const load = (id: string) => {
      calls.push(id)
      return fixtureKey(id)
    }
    const staged = await stage(cfg, request, dir, load)
    assert.deepEqual(
      calls,
      providers.map((p) => p.id),
    )
    cfg.approvedFingerprint = staged.fingerprint
    cfg.approvalReference = 'mock'
    const before = keys.size
    await assert.rejects(
      () => launch(cfg, request, dir, 'RUN-15-hosted-01', refreshed),
      /version changed for context/,
    )
    assert.equal(keys.size, before)
    await launch(cfg, request, dir, 'RUN-15-hosted-01', load)
    assert.deepEqual(
      calls,
      [...providers, ...providers].map((p) => p.id),
    )
    assert(!JSON.stringify([...keys.values()]).includes('fixture-exa'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('stale rosters and incorrect Parallel tool selections stop before any project writes', async () => {
  const { cfg, request, keys, wire } = simulation()
  const stale = structuredClone(cfg)
  stale.environments.old = stale.environments.perplexity
  delete stale.environments.perplexity
  await assert.rejects(() => stage(stale, request, '', fixtureKey), /environment list/)
  assert.equal(wire.length, 0)
  const dir = mkdtempSync(tmpdir() + '/hosted-')
  try {
    for (const tools of [
      ['web_search', 'web_fetch'],
      [...toolsFor('parallel'), 'web_monitor_create'],
    ]) {
      cfg.environments.parallel.tools = tools
      const broad = async (path: string, body?: object, key?: string) =>
        path.endsWith('/servers/parallel/tools')
          ? { items: tools.map((name) => ({ name })) }
          : request(path, body, key)
      await assert.rejects(() => stage(cfg, broad, dir, fixtureKey), /Parallel tool selection changed/)
    }
    const anonymous: Request = async (path, body, key) =>
      path.endsWith('/servers/parallel/tools')
        ? {
            items: [
              { name: 'web_fetch' },
              { name: 'web_search', inputSchema: { properties: { client_model: {} } } },
            ],
          }
        : request(path, body, key)
    cfg.environments.parallel.tools = ['web_search', 'web_fetch']
    await assert.rejects(() => stage(cfg, anonymous, dir, fixtureKey), /anonymous access/)
    assert.equal(keys.size, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('native inventory checks capture capabilities without treating annotation hints as authorization', async () => {
  const { cfg, request, keys } = simulation()
  const discovery: Request = async (path, body, key) => {
    if (!path.endsWith('/servers/firecrawl/tools')) return request(path, body, key)
    const items = toolsFor('firecrawl').map((name) => ({
      name,
      annotations: { readOnlyHint: name !== 'firecrawl_crawl' },
    }))
    return {
      items: [
        ...items,
        { name: 'firecrawl_usage_dashboard', _meta: { ui: { visibility: ['app'] } } },
        {
          name: 'firecrawl_save_skill',
          annotations: { readOnlyHint: false, destructiveHint: true },
        },
      ],
    }
  }
  const report = await inspect(cfg, discovery, fixtureKey)
  const s = report.stack.find((t) => t.provider === 'firecrawl')
  assert.deepEqual(s.toolHints, {
    appOnly: ['firecrawl_usage_dashboard'],
    potentiallyMutating: ['firecrawl_crawl', 'firecrawl_save_skill'],
    destructive: ['firecrawl_save_skill'],
    unspecified: ['firecrawl_usage_dashboard'],
  })
  await assert.rejects(() => stage(cfg, discovery, '', fixtureKey), /Unexpected tool list/)
  delete cfg.reviewedToolDigest
  cfg.reviewedReadOnlyTools = true
  await assert.rejects(() => stage(cfg, request, '', fixtureKey), /Review native tool permissions/)
  assert.equal(keys.size, 0)
})
test('a review expires for changed definitions or client visibility even when tool names match', async () => {
  const { cfg, request, keys } = simulation()
  const baseline = await inspect(cfg, request, fixtureKey)
  assert(baseline.reviewMatches)
  assert.equal(baseline.reviewDigest, cfg.reviewedToolDigest)
  for (const suffix of ['/servers/firecrawl/tools', '/clients/client1']) {
    const changed: Request = async (path, body, key) => {
      const res = await request(path, body, key)
      if (!path.endsWith(suffix)) return res
      if (res.items) res.items[0].annotations = { readOnlyHint: false }
      else res.config = { ...res.config, respectToolVisibility: false }
      return res
    }
    assert.equal((await inspect(cfg, changed, fixtureKey)).reviewMatches, false)
    await assert.rejects(() => stage(cfg, changed, '', fixtureKey), /changed since review/)
  }
  assert.equal(keys.size, 0)
})

test('declaring a reduced native profile or restoring feedback cannot make an incorrect setup pass', async () => {
  for (const [provider, names] of Object.entries({
    exa: ['web_search_exa', 'web_fetch_exa'],
    firecrawl: ['firecrawl_search', 'firecrawl_scrape', 'firecrawl_parse'],
    context: [...toolsFor('context'), 'feedback'],
    perplexity: ['perplexity_search', 'perplexity_context'],
  })) {
    const { cfg, request, keys } = simulation()
    cfg.environments[provider].tools = names
    const changed: Request = async (path, body, key) =>
      path.endsWith('/servers/' + provider + '/tools')
        ? { items: names.map((name) => ({ name })) }
        : request(path, body, key)
    await assert.rejects(
      () => stage(cfg, changed, '', fixtureKey),
      /Missing expected native tools|feedback is available/,
    )
    assert.equal(keys.size, 0)
  }
})

test('no changes with mixed tools or wrong endpoint and no launches without sign-off', async () => {
  const dir = mkdtempSync(tmpdir() + '/hosted-')
  try {
    const { cfg, mode, request, keys } = simulation()
    mode.extraServer = true
    await assert.rejects(() => stage(cfg, request, dir, fixtureKey))
    mode.extraServer = false
    mode.changeServer = true
    await assert.rejects(() => stage(cfg, request, dir, fixtureKey))
    assert.equal(keys.size, 0)
    mode.changeServer = false
    const info = await stage(cfg, request, dir, fixtureKey)
    assert.equal(info.sessionsStarted, 0)
    await assert.rejects(() => launch(cfg, request, dir, 'RUN-15-hosted-01', fixtureKey))
    cfg.approvalReference = 'fixture'
    cfg.approvedFingerprint = info.fingerprint
    await assert.rejects(() => launch(cfg, request, dir, 'RUN-100-hosted-01', fixtureKey))
    cfg.clientVersion = 'v2'
    await assert.rejects(() => launch(cfg, request, dir, 'RUN-15-hosted-01', fixtureKey))
    assert.equal(keys.size, 7)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
test('a selected sample stages one persona and launches exactly one set of five', async () => {
  const dir = mkdtempSync(tmpdir() + '/hosted-')
  try {
    const { cfg, request, wire, keys } = simulation()
    const [first, second] = protocol.samples
    assert.deepEqual(
      plan('sample', [second]),
      plan('sample').filter((r) => r.id === second),
    )
    assert.throws(() => plan('full', [first]), /sample only/)
    for (const invalid of [null, [], [first, first], ['unknown'], first]) {
      cfg.sampleIds = invalid
      await assert.rejects(() => stage(cfg, request, dir, fixtureKey), /sample only/)
    }
    cfg.sampleIds = [first]
    await assert.rejects(() => stage(cfg, request, dir, fixtureKey), /ceiling/)
    assert.equal(wire.length, 0)
    cfg.maxSessions = 5
    const info = await stage(cfg, request, dir, fixtureKey)
    assert.equal(info.staged, 1)
    assert.equal(info.sessionsStarted, 0)
    assert.equal(keys.size, 3)
    const state = read(dir + '/stage.json')
    assert.deepEqual(Object.keys(state.personas), [plan('sample', [first])[0].persona])
    assert.deepEqual(Object.keys(state.goals), [first])
    cfg.approvalReference = 'sample only'
    cfg.approvedFingerprint = info.fingerprint
    await assert.rejects(() => launch(cfg, request, dir, 'RUN-15-hosted-01', fixtureKey))
    const run = await launch(cfg, request, dir, 'RUN-5-hosted-01', fixtureKey)
    assert.equal(run.runIds.length, 1)
    assert.deepEqual(await launch(cfg, request, dir, 'RUN-5-hosted-01', fixtureKey), run)
    const starts = wire.filter((req) => req.path.endsWith('/runs'))
    assert.equal(starts.length, 1)
    assert.equal(new Set(starts[0].body.environmentIds).size, 5)
    const judged =
      (status: string): Request =>
      async (...args) => {
        const response = await request(...args)
        if (args[0].includes('/sessions?')) {
          for (const s of response.items) {
            s.judges = { goalCompletion: { status, verdict: { score: 0.8 } } }
            s.goalScore = { limitationExplained: false }
          }
        }
        return response
      }
    for (const pending of ['queued', 'running']) {
      assert.deepEqual(await collect(cfg, judged(pending), dir), { [first]: 'running' })
    }
    assert.deepEqual(await collect(cfg, judged('scored'), dir), { [first]: 'completed' })
    const record = read(dir + '/sessions/' + first + '-exa.json')
    assert.equal(record.goalJudge.verdict.score, 0.8)
    assert.equal(record.platformGrade.limitationExplained, false)
    assert.deepEqual(prepare(cfg, dir), { packets: 5, missing: 0 })
    cfg.sampleIds = [second]
    await assert.rejects(() => collect(cfg, request, dir), /Wrong sample/)
    assert.throws(() => prepare(cfg, dir), /Wrong sample/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('null transcript environments require a unique runtime, attempt and target match', async () => {
  const dir = mkdtempSync(tmpdir() + '/hosted-')
  try {
    const { cfg, request } = simulation()
    cfg.sampleIds = ['S02']
    cfg.maxSessions = 5
    const info = await stage(cfg, request, dir, fixtureKey)
    cfg.approvalReference = 'sample only'
    cfg.approvedFingerprint = info.fingerprint
    const run = await launch(cfg, request, dir, 'RUN-5-hosted-01', fixtureKey)
    const id = run.runIds[0]
    const withTargets =
      (fault = ''): Request =>
      async (...args) => {
        const path = args[0]
        const response = await request(...args)
        if (path.endsWith('/goal-runs/' + id)) {
          response.attempts = providers.map((p) => ({
            chatSessionId: 'runtime-' + id + '_' + p.id,
            targetId: 'environment:env_' + p.id,
            hostId: cfg.clientId,
          }))
          response.targets = response.attempts.map(({ targetId, hostId }: any) => ({
            targetId,
            hostId,
            modelId: cfg.modelId,
          }))
          if (fault === 'duplicate') response.attempts.push(response.attempts.at(-1))
          if (fault === 'missing') response.attempts.pop()
          if (fault === 'target') response.targets.pop()
          if (fault === 'client') response.targets.at(-1).hostId = 'different'
        }
        if (path.startsWith('/chat-sessions/') && !path.includes('/trace?'))
          response.environmentId = fault === 'conflict' ? 'env_exa' : null
        return response
      }
    for (const fault of ['duplicate', 'missing', 'target', 'client', 'conflict'])
      await assert.rejects(
        () => collect(cfg, withTargets(fault), dir),
        /Duplicate runtime|Ambiguous environment|run target|target client|Conflicting session/,
      )
    assert.deepEqual(await collect(cfg, withTargets(), dir), { S02: 'completed' })
    for (const p of providers) {
      const record = read(dir + '/sessions/S02-' + p.id + '.json')
      assert.equal(record.session, id + '_' + p.id)
      assert.equal(record.environmentId, cfg.environments[p.id].environmentId)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('blind review hides native tools and run identifiers while retaining the cited answer', async () => {
  const dir = mkdtempSync(tmpdir() + '/hosted-')
  try {
    const { cfg, request } = simulation()
    const info = await stage(cfg, request, dir, fixtureKey)
    cfg.approvalReference = 'mock'
    cfg.approvedFingerprint = info.fingerprint
    await launch(cfg, request, dir, 'RUN-15-hosted-01', fixtureKey)
    await collect(cfg, request, dir)
    const file = dir + '/sessions/S02-exa.json'
    const record = read(file)
    record.messages[1].content = [
      { type: 'reasoning', text: 'private reasoning fixture' },
      {
        type: 'resource',
        resource: {
          uri: 'memory://private-path',
          mimeType: 'application/json',
          blob: Buffer.from(
            JSON.stringify({
              apiKey: 'fixture-credential',
              passage: 'A cited resource excerpt',
              provider: 'visible supplier',
            }),
          ).toString('base64'),
        },
      },
      { type: 'resource', resource: { mimeType: 'image/png', blob: 'untrusted-binary' } },
      { type: 'resource', resource: { mimeType: 'application/json', blob: 'invalid' } },
      { type: 'tool_call', name: 'fixture-name', arguments: {} },
      { toolName: 'agent_run', output: 'agent_run_123abc' },
      { toolName: 'agent_run_status', output: 'Ready' },
      { toolName: 'answer', output: 'The answer is at https://example.org/verified.' },
      {
        toolName: 'firecrawl_search',
        output: 'alexandria_library_read / shopping_search / people_company_search',
      },
      { toolName: 'web_research', output: 'perplexity_research' },
    ]
    save(file, record)
    prepare(cfg, dir)
    const html = readFileSync(dir + '/grade.html', 'utf8')
    assert(
      !/agent_run|alexandria_library_read|shopping_search|people_company_search|firecrawl_search|web_research|perplexity_research|"toolName":"answer"/.test(
        html,
      ),
    )
    assert(html.includes('A cited resource excerpt') && html.includes('[Unreadable JSON resource]'))
    assert(!/fixture-credential|untrusted-binary|private-path|visible supplier/.test(html))
    assert(!html.includes('private reasoning fixture') && !html.includes('fixture-name'))
    assert(html.includes('The answer is at https://example.org/verified.'))
    assert.deepEqual(read(file), record)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('mock cloud: stage, dropped launch reply, resume, paged collection, blind grade and offline replay', async () => {
  const dir = mkdtempSync(tmpdir() + '/hosted-')
  try {
    const { cfg, mode, request, keys } = simulation('full')
    const info = await stage(cfg, request, dir, fixtureKey)
    cfg.approvalReference = 'mock'
    cfg.approvedFingerprint = info.fingerprint
    mode.dropOnce = true
    await assert.rejects(
      () => launch(cfg, request, dir, 'RUN-100-hosted-01', fixtureKey),
      /lost response/,
    )
    const a = await launch(cfg, request, dir, 'RUN-100-hosted-01', fixtureKey)
    const b = await launch(cfg, request, dir, 'RUN-100-hosted-01', fixtureKey)
    assert.deepEqual(a, b)
    assert.equal(keys.size, 44)
    const outcomes = await collect(cfg, request, dir)
    assert.equal(Object.keys(outcomes).length, 20)
    assert.equal(read(dir + '/sessions/S01-exa.json').messages.length, 2)
    assert.equal(read(dir + '/sessions/S01-exa.json').metrics.elapsedMs, 1134)
    assert.equal(prepare(cfg, dir).packets, 100)
    const map = read(dir + '/private-map.json')
    const reviews = map.mapping.map((v: any) => {
      const q = tasks.find((t) => t.id === v.task)!
      const r = blank(q, v.id)
      r.answerSet = q.expectedSet
      Object.values(r.checks).forEach((c) =>
        Object.assign(c, { correct: true, seen: true, supported: true, evidence: 'test citation' }),
      )
      return r
    })
    save(dir + '/grades.json', { digest: map.packetDigest, reviews })
    const got = replay(cfg, dir, dir + '/grades.json')
    assert.equal(got.recorded, 100)
    assert.equal(got.rows.filter((r) => r.onTime).length, 100)
    assert.equal(got.tracks.quick.byProvider.exa.usdPerSupported, null)
    save(dir + '/grades.json', { digest: 'different batch', reviews })
    assert.throws(() => replay(cfg, dir, dir + '/grades.json'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

import { restore } from '../src/restore.ts'
test('truncated transcripts stay ungraded until a full, identified local export arrives', async () => {
  const dir = mkdtempSync(tmpdir() + '/hosted-')
  try {
    const { cfg, mode, request } = simulation()
    const info = await stage(cfg, request, dir, fixtureKey)
    cfg.approvalReference = 'fixture'
    cfg.approvedFingerprint = info.fingerprint
    mode.truncated = true
    await launch(cfg, request, dir, 'RUN-15-hosted-01', fixtureKey)
    await collect(cfg, request, dir)
    await assert.rejects(() => collect({ ...cfg, scope: 'full' }, request, dir))
    const file = dir + '/sessions/S02-exa.json',
      session = read(file)
    assert(session.truncated)
    assert.notEqual(session.session, session.runtimeKey)
    const path = dir + '/export.jsonl'
    const row = {
      sessionId: session.session,
      environmentId: 'env_exa',
      messages: [
        { role: 'user', parts: ['x'] },
        { role: 'assistant', parts: ['a'] },
      ],
    }
    save(path, JSON.stringify({ ...row, environmentId: 'env_context' }))
    await assert.rejects(() => restore(cfg, dir, path))
    save(path, JSON.stringify({ ...row, chatSessionId: 'wrong' }))
    await assert.rejects(() => restore(cfg, dir, path), /identity/)
    const nested = {
      session: { id: session.session, complete: true, messageCount: 2 },
      source: {
        goalRunId: session.runId,
        goalId: read(dir + '/stage.json').goals.S02,
        targetId: 'environment:env_exa',
      },
      messages: row.messages,
    }
    for (const invalid of [
      { ...nested, session: { ...nested.session, complete: false } },
      { ...nested, session: { ...nested.session, messageCount: 3 } },
      { ...nested, source: { ...nested.source, targetId: 'environment:env_context' } },
      { ...nested, source: { ...nested.source, goalRunId: 'other' } },
      { ...nested, source: { ...nested.source, goalId: 'other' } },
    ]) {
      save(path, JSON.stringify(invalid))
      await assert.rejects(() => restore(cfg, dir, path), /Incomplete exported|Export .*mismatch/)
    }
    save(path, JSON.stringify(nested))
    assert.equal((await restore(cfg, dir, path)).restored, 1)
    assert.equal(read(file).truncated, false)
    const next = read(dir + '/sessions/S02-context.json')
    save(path, JSON.stringify({ messages: row.messages, chatSessionId: next.runtimeKey }))
    assert.equal((await restore(cfg, dir, path)).restored, 1)
    assert.equal(read(file).truncated, false)
    assert.equal(prepare(cfg, dir).packets, 15)
    const map = read(dir + '/private-map.json')
    const reviews = map.mapping.map((v: any) => {
      const r = blank(tasks.find((t) => t.id === v.task)!, v.id, 'ungraded')
      r.notes = 'Transcript pending'
      return r
    })
    save(dir + '/grades.json', { digest: map.packetDigest, reviews })
    const out = replay(cfg, dir, dir + '/grades.json')
    assert.equal(out.rows.filter((r) => r.eligible).length, 0)
    reviews[0].status = 'error'
    reviews[1].status = 'error'
    save(dir + '/grades.json', { digest: map.packetDigest, reviews })
    assert.throws(() => replay(cfg, dir, dir + '/grades.json'), /Truncated sessions/)
    await assert.rejects(() => restore(cfg, dir, path))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
