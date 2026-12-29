// MCPJam v1 preview. All requests go to the fixed MCPJam origin.
// Only explicit server creation sends a provider credential. No direct-provider fallback.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import {
  checkEndpoint,
  digest,
  hash,
  plan,
  protocol,
  providers,
  read,
  save,
  present,
  createGoal,
} from './plan.ts'
import { emptyMetrics } from './score.ts'

export type Request = (path: string, body?: object, key?: string) => Promise<any>
const base = 'https://app.mcpjam.com/api/v1'
const segment = (s: string) => {
  assert(
    typeof s === 'string' && /^[A-Za-z0-9_-]{1,180}$/.test(s),
    'Missing or invalid MCPJam identifier',
  )
  return s
}
const same = (a: unknown, b: unknown) => a !== undefined && b !== undefined && hash(a) === hash(b)
export function api(token = process.env.MCPJAM_API_KEY): Request {
  assert(
    token && token.startsWith('sk_'),
    'Set MCPJAM_API_KEY in the runner environment. No cloud call made.',
  )
  return async (path, body, key) => {
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        authorization: 'Bearer ' + token,
        accept: 'application/json',
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(45000),
    })
    if (!response.ok) {
      const wait = response.headers.get('retry-after')
      throw Error(
        'MCPJam ' +
          response.status +
          ' on ' +
          path.split('?')[0] +
          (wait ? ' (Retry-After ' + wait + ')' : '') +
          '. Stopped. Keep the current batch and local state.',
      )
    }
    return response.json()
  }
}
export async function inventory(request: Request, project?: string) {
  if (!project)
    return (await request('/projects')).items.map(({ id, name, role }: any) => ({ id, name, role }))
  const out: any = {}
  for (const kind of ['clients', 'servers', 'environments']) {
    out[kind] = (await request('/projects/' + segment(project) + '/' + kind)).items.map((v: any) => ({
      id: v.id,
      name: v.name,
      model: v.modelId,
      transport: v.transportType,
      enabled: v.enabled,
      hostId: v.hostId,
      origin: v.url?.startsWith('https://') ? new URL(v.url).origin : undefined,
    }))
  }
  return out
}
async function getTools(request: Request, path: string) {
  const items: any[] = []
  let cursor
  for (let page = 0; page < 20; page++) {
    const data = await request(path, cursor ? { cursor } : {})
    items.push(...data.items)
    if (!data.nextCursor) return items.toSorted((a, b) => a.name.localeCompare(b.name))
    cursor = data.nextCursor
  }
  throw Error('Truncated tool inventory')
}
function checkTools(provider: string, tools: any[]) {
  const names = tools.map((t) => t.name).sort()
  assert(names.length && new Set(names).size === names.length, 'Empty or duplicate tools')
  if (provider === 'parallel') {
    assert(
      same(names, ['web_fetch', 'web_search']),
      'Parallel must expose only web_search and web_fetch. Check the saved tools parameter.',
    )
    // Parallel documents these input fields only for keyless connections.
    for (const tool of tools) {
      const fields = tool.inputSchema?.properties ?? {}
      assert(
        !Object.hasOwn(fields, 'client_model') && !Object.hasOwn(fields, 'session_id'),
        'Parallel reports anonymous access. Check the saved bearer credential in MCPJam.',
      )
    }
  }
  if (provider === 'perplexity')
    assert(
      names.includes('perplexity_search') && names.includes('perplexity_context'),
      'Perplexity search or page reading is unavailable',
    )
  return names
}

// Only create a missing connection. A reused endpoint may have different credentials.
export async function connect(
  projectId: string,
  providerId: string,
  request: Request,
  loadKey: (id: string) => string,
) {
  assert(providerId === 'parallel' || providerId === 'perplexity', 'Choose parallel or perplexity')
  const provider = providers.find((p) => p.id === providerId)!
  checkEndpoint(provider)
  const path = '/projects/' + segment(projectId) + '/servers'
  const servers = (await request(path)).items
  const name = 'Web search - ' + provider.label
  const matches = servers.filter((s: any) => s.url === provider.url || s.name === name)
  assert(matches.length <= 1, 'Multiple candidate connections. Review the saved servers in MCPJam.')
  const created = matches.length === 0
  const server = created
    ? await request(path, {
        name,
        transportType: 'http',
        enabled: true,
        url: provider.url,
        useOAuth: false,
        hasBearerToken: true,
        headers: { Authorization: 'Bearer ' + loadKey(providerId) },
      })
    : matches[0]
  const detail = path + '/' + segment(server.id)
  const saved = await request(detail)
  assert(
    saved.id === server.id &&
      (!saved.projectId || saved.projectId === projectId) &&
      saved.enabled &&
      saved.transportType === 'http' &&
      saved.url === provider.url,
    'Check the saved server settings in MCPJam. No existing connection was overwritten.',
  )
  const tools = checkTools(providerId, await getTools(request, detail + '/tools'))
  return { provider: providerId, serverId: saved.id, created, tools }
}

function checkRoster(cfg: any) {
  assert.deepEqual(
    Object.keys(cfg.environments ?? {}).sort(),
    providers.map((p) => p.id).sort(),
    'Update the environment list in .local/live.json to match configs/live.example.json',
  )
}
export async function inspect(cfg: any, request: Request) {
  checkRoster(cfg)
  const root = '/projects/' + segment(cfg.projectId)
  segment(cfg.clientId)
  segment(cfg.batch)
  assert(
    present(cfg.clientVersion) && present(cfg.modelId),
    'Document the actual client version and model',
  )
  const client = await request(root + '/clients/' + cfg.clientId)
  assert(client.id === cfg.clientId && !client.hasComputer, 'Client mismatch or computer access enabled')
  assert(client.config != null, 'Missing client configuration')
  const servers = (await request(root + '/servers')).items
  const stack: any[] = []
  for (const provider of providers) {
    const p = cfg.environments[provider.id]
    const id = segment(p.environmentId)
    const path = root + '/environments/' + id
    const meta = await request(path)
    const r = await request(path + '/resolve')
    assert(
      meta.projectId === cfg.projectId &&
        meta.hostId === cfg.clientId &&
        !meta.archived &&
        r.environment.id === id &&
        r.hostId === cfg.clientId,
      'Wrong environment for ' + provider.id,
    )
    assert(
      !meta.skillSelection?.skillIds?.length && !meta.secretSelection?.secretIds?.length,
      'Use a clean comparison environment',
    )
    assert((r.effectiveModelId ?? r.modelId) === cfg.modelId, 'Model mismatch for ' + provider.id)
    assert.equal(r.effectiveServerIds.length, 1, 'Expected exactly one effective MCP server')
    const s = servers.find((v: any) => v.id === r.effectiveServerIds[0])
    assert(
      s?.enabled && s.transportType === 'http' && s.url === provider.url,
      'Unexpected hosted endpoint for ' + provider.id,
    )
    const tools = await getTools(request, root + '/servers/' + segment(s.id) + '/tools')
    checkTools(provider.id, tools)
    stack.push({
      provider: provider.id,
      environmentId: id,
      revision: r.environment.revision,
      configId: r.hostConfigId,
      serverId: s.id,
      serverUpdated: s.updatedAt ?? null,
      model: cfg.modelId,
      tools: tools.map((t) => t.name),
      schemaDigest: hash(tools),
      tier: p.tier,
    })
  }
  assert(new Set(stack.map((r) => r.configId)).size === 1, 'Mismatched client configs')
  const { approvalReference, approvedFingerprint, ...settings } = cfg
  return { fingerprint: hash({ digest, settings, stack, client: hash(client.config) }), stack }
}
export function checkConfig(cfg: any) {
  checkRoster(cfg)
  const rows = plan(cfg.scope)
  assert(
    ['sample', 'full'].includes(cfg.scope) && cfg.maxSessions === rows.length * providers.length,
    'Wrong scope/session ceiling',
  )
  assert(
    Number.isInteger(cfg.expectedSponsoredPerGoal) &&
      cfg.expectedSponsoredPerGoal >= 0 &&
      cfg.expectedSponsoredPerGoal <= 5,
    'Set expected sponsorship explicitly',
  )
  assert(cfg.reviewedReadOnlyTools === true, 'Review and restrict tools before staging')
  for (const p of providers) {
    const e = cfg.environments[p.id]
    segment(e.environmentId)
    assert(
      present(e.tier) && e.tools.length && e.tools.every(present),
      'Record tier and tool set for ' + p.id,
    )
  }
  assert(
    new Set(providers.map((p) => cfg.environments[p.id].environmentId)).size === providers.length,
    'Environments must be distinct',
  )
}
function confirmStack(cfg: any, check: any) {
  for (const s of check.stack) {
    const declared = cfg.environments[s.provider].tools.toSorted()
    assert(
      same([...s.tools].sort(), declared),
      'Unexpected tool list on ' + s.provider + ' — update the actual exposure or review the change',
    )
  }
}
export const stagePath = (dir: string) => dir + '/stage.json'
export async function stage(cfg: any, request: Request, dir: string) {
  checkConfig(cfg)
  const check = await inspect(cfg, request)
  confirmStack(cfg, check)
  const root = '/projects/' + cfg.projectId
  const file = stagePath(dir)
  const state = existsSync(file)
    ? readState(cfg, dir)
    : {
        project: cfg.projectId,
        batch: cfg.batch,
        scope: cfg.scope,
        fingerprint: check.fingerprint,
        digest,
        stack: check.stack,
        personas: {},
        goals: {},
      }
  assert(state.fingerprint === check.fingerprint, 'This batch already has a different configuration')
  const create = async (kind: string, name: string, body: any) => {
    const resource = await request(
      root + '/' + kind,
      body,
      hash([cfg.projectId, cfg.batch, kind, name, check.fingerprint]),
    )
    assert.equal(resource.projectId, cfg.projectId)
    return segment(resource.id)
  }
  // Checkpoint each ID. Identical requests carry identical idempotency keys on resume.
  for (const [k, persona] of Object.entries(protocol.personas)) {
    state.personas[k] ??= await create('personas', k, persona)
    save(file, state)
  }
  state.swarmId ??= await create('swarms', cfg.batch, {
    name: 'Hosted search ' + cfg.batch,
    iterations: 1,
    maxTurns: protocol.tracks.research.maxTurns,
    environmentIds: check.stack.map((s) => s.environmentId),
  })
  save(file, state)
  for (const row of plan(cfg.scope)) {
    const body = createGoal(row, state.personas[row.persona], state.swarmId, cfg.environments)
    state.goals[row.id] ??= await create('goals', row.id, body)
    save(file, state)
  }
  return { staged: Object.keys(state.goals).length, fingerprint: state.fingerprint, sessionsStarted: 0 }
}
export function readState(cfg: any, dir: string) {
  const state = read(stagePath(dir))
  assert(
    state.project === cfg.projectId && state.scope === cfg.scope && state.batch === cfg.batch,
    'Wrong project, scope or batch',
  )
  assert.equal(state.digest, digest, 'Revert to the staged bank and scoring version')
  return state
}
export async function launch(cfg: any, request: Request, dir: string, confirm: string) {
  checkConfig(cfg)
  const state = readState(cfg, dir)
  assert(
    present(cfg.approvalReference) && cfg.approvedFingerprint === state.fingerprint,
    'Record written MCPJam approval for this exact plan',
  )
  assert(confirm === 'RUN-' + cfg.maxSessions + '-' + cfg.batch, 'Missing explicit launch confirmation')
  const check = await inspect(cfg, request)
  confirmStack(cfg, check)
  assert.equal(
    state.fingerprint,
    check.fingerprint,
    'Deployment changed. Recheck settings and approval.',
  )
  const root = '/projects/' + segment(cfg.projectId)
  const rows = plan(cfg.scope)
  for (const [k, v] of Object.entries(protocol.personas)) {
    const live = await request(root + '/personas/' + segment(state.personas[k]))
    for (const [field, value] of Object.entries(v as object))
      assert.equal(live[field], value, 'Persona changed')
  }
  const group = 'hs-' + hash([cfg.batch, state.fingerprint]).slice(0, 40)
  const launches: string[] = []
  for (const row of rows) {
    const goal = segment(state.goals[row.id])
    const file = dir + '/launch/' + row.id + '.json'
    if (existsSync(file)) {
      const previous = read(file)
      assert(previous.group === group && previous.goalId === goal, 'Launch record mismatch')
      assert(
        !previous.funding || previous.funding.total === providers.length,
        'Unexpected session count in existing receipt',
      )
      launches.push(segment(previous.id))
      continue
    }
    const live = await request(root + '/goals/' + goal)
    const body = createGoal(row, state.personas[row.persona], state.swarmId, cfg.environments)
    for (const [k, v] of Object.entries(body)) {
      if (k === 'judge') {
        assert(live.judge?.enabled && live.judge?.autoRun, 'Judge disabled')
        continue
      }
      if (k === 'environmentIds' && Array.isArray(v) && Array.isArray(live[k])) {
        assert(same(live[k].toSorted(), v.toSorted()), 'Goal environments changed')
        continue
      }
      assert(same(live[k], v), 'Goal changed before launch: ' + row.id + ' ' + k)
    }
    const key = hash([group, goal, row.id])
    const receipt = await request(
      root + '/goals/' + goal + '/runs',
      {
        swarmRunId: group,
        environmentIds: body.environmentIds,
        expectedSponsored: cfg.expectedSponsoredPerGoal,
      },
      key,
    )
    assert(receipt.goalId === goal && receipt.projectId === cfg.projectId && segment(receipt.id))
    save(file, { group, id: receipt.id, goalId: goal, key, funding: receipt.funding ?? null })
    assert(
      !receipt.funding || receipt.funding.total === providers.length,
      'Unexpected session count. Stopped.',
    )
    launches.push(receipt.id)
  }
  return { group, runIds: launches }
}

export function sanitize(value: any): any {
  if (Array.isArray(value)) return value.map(sanitize)
  if (typeof value === 'string')
    return value
      .replace(/\bBearer\s+[^\s"',;]+/gi, 'Bearer [redacted]')
      .replace(
        /((?:x-api-key|api_key|auth_token|authorization|access_token|cookie)["']?\s*[:=]\s*["']?)[^,;\s"'&}]+/gi,
        '$1[redacted]',
      )
      .replace(/\b(?:sk[-_]|fc-|pplx-|par-)[A-Za-z0-9_-]{10,}/g, '[redacted]')
      .replace(
        /([?&](?:key|auth|api[_-]?key|token|signature|access_token)=)[^&#\s"']+/gi,
        '$1[redacted]',
      )
      .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [
        k,
        /(authorization|cookie|api.?key|secret|access.?token|auth.?token|password|credential|headers)/i.test(
          k,
        )
          ? '[redacted]'
          : sanitize(v),
      ]),
    )
  return value
}
async function sessionDetail(request: Request, project: string, id: string) {
  const path = '/chat-sessions/' + segment(id)
  const data = await request(path + '?projectId=' + project + '&limit=200')
  assert(data.sessionId === id && data.projectId === project, 'Session identity mismatch')
  const messages = [...data.messages]
  let next = data.nextMessageIndex
  for (let i = 0; i < 40 && next != null; i++) {
    const page = await request(
      path + '?projectId=' + project + '&limit=200&afterMessageIndex=' + Number(next),
    )
    assert(page.sessionId === id && page.projectId === project)
    messages.push(...page.messages)
    next = page.nextMessageIndex
  }
  const byIndex = new Map(messages.map((m: any) => [m.index, m]))
  const log = [...byIndex.values()].sort((a, b) => a.index - b.index)
  const truncated = !!(
    !log.length ||
    data.transcriptUnavailable ||
    next != null ||
    data.messageCount !== log.length ||
    log.some((m) => m.truncated)
  )
  let trace: any = null
  try {
    trace = await request(path + '/trace?projectId=' + project + '&limit=20&includeSpans=true')
  } catch {
    /* Save the transcript even when optional telemetry is unavailable. */
  }
  if (trace) assert(trace.sessionId === id, 'Trace identity mismatch')
  const turns = trace?.turns ?? []
  const complete =
    turns.length === trace?.turnCount &&
    turns.length > 0 &&
    new Set(turns.map((t: any) => t.promptIndex)).size === turns.length
  const m = emptyMetrics()
  if (complete) {
    const elapsed =
      Math.max(...turns.map((t: any) => t.endedAt)) - Math.min(...turns.map((t: any) => t.startedAt))
    if (Number.isSafeInteger(elapsed) && elapsed >= 0) m.elapsedMs = elapsed
  }
  m.inputTokens = data.usage?.cumulativeInputTokens ?? null
  m.outputTokens = data.usage?.cumulativeOutputTokens ?? null
  for (const key of ['inputTokens', 'outputTokens'] as const) {
    if (m[key] === null && complete && turns.every((t: any) => Number.isFinite(t.usage?.[key])))
      m[key] = turns.reduce((a: number, t: any) => a + t.usage[key], 0)
  }
  return {
    meta: data,
    log,
    trace,
    m,
    truncated,
    traceComplete: complete && !turns.some((t: any) => t.spansUnavailable || t.spansTruncated),
  }
}
export async function collect(cfg: any, request: Request, dir: string) {
  const state = readState(cfg, dir)
  const project = segment(cfg.projectId),
    root = '/projects/' + project
  const status: Record<string, string> = {}
  for (const row of plan(cfg.scope)) {
    const filename = dir + '/launch/' + row.id + '.json'
    if (!existsSync(filename)) {
      status[row.id] = 'not launched'
      continue
    }
    const a = read(filename),
      path = root + '/goal-runs/' + segment(a.id)
    const cache = dir + '/outcomes/' + row.id + '.json'
    if (existsSync(cache)) {
      const last = read(cache)
      if (
        last.runId === a.id &&
        last.status === 'completed' &&
        !last.missing.length &&
        row.order.every((k) => existsSync(dir + '/sessions/' + row.id + '-' + k + '.json'))
      ) {
        status[row.id] = last.status
        continue
      }
    }
    const live = await request(path)
    assert(live.projectId === project && live.id === a.id && live.goalId === state.goals[row.id])
    status[row.id] = live.cleanupPending ? 'running' : live.status
    if (live.status === 'running' || live.cleanupPending) continue
    if (live.frozenGoal) assert(live.frozenGoal.goal === row.goal, 'Frozen goal mismatch')
    const sessions = await request(path + '/sessions?limit=200')
    assert(!sessions.nextCursor && sessions.items.length <= 5, 'Unexpected session fan-out')
    const mapped = new Set<string>()
    for (const s of sessions.items) {
      // The document ID indexes GET /chat-sessions. chatSessionId is a runtime key.
      const id = segment(s.id)
      assert(
        s.projectId === project &&
          (!s.runId || s.runId === a.id) &&
          (!s.goalId || s.goalId === a.goalId),
        'Wrong run session',
      )
      const { meta, log, trace, m, truncated, traceComplete } = await sessionDetail(request, project, id)
      assert(!meta.chatSessionId || meta.chatSessionId === s.chatSessionId, 'Inconsistent session keys')

      const match = state.stack.find((x: any) => x.environmentId === meta.environmentId)
      if (!match || mapped.has(match.provider))
        throw Error('Ambiguous environment. No inference from client or order: ' + row.id)
      mapped.add(match.provider)
      assert(
        (!meta.goalRunId || meta.goalRunId === a.id) && (!meta.goalId || meta.goalId === a.goalId),
        'Unmatched session',
      )
      assert(!meta.modelId || meta.modelId === match.model, 'Unexpected session model')
      m.calls = s.toolCallCount ?? null
      const item = {
        canceled: live.canceled ?? false,
        needsAudit:
          !!meta.browser ||
          meta.toolMode === 'auto' ||
          !!trace?.turns?.some((turn: any) => turn.setupStatus === 'incomplete' || turn.browser),
        provider: match.provider,
        task: row.id,
        session: id,
        runtimeKey: s.chatSessionId,
        runId: a.id,
        model: meta.modelId,
        metrics: m,
        outcome: s.outcome ?? null,
        platformGrade: s.goalScore ?? null,
        traceComplete,
        truncated,
        messages: log,
        trace,
      }
      save(dir + '/sessions/' + row.id + '-' + match.provider + '.json', sanitize(item))
    }
    const missing = row.order.filter((k) => !mapped.has(k))
    save(
      cache,
      sanitize({
        status: live.status,
        canceled: live.canceled ?? false,
        runId: a.id,
        attempts: live.attempts,
        missing,
        summary: live.summary,
      }),
    )
    if (missing.length) status[row.id] += ' (no session: ' + missing.join(', ') + ')'
  }
  return status
}
