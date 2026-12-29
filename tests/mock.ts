import { providers, read, root, hash } from '../src/plan.ts'
import { type Request, toolReviewDigest } from '../src/swarm.ts'
import assert from 'node:assert/strict'

export const fixtureKey = (id: string) => ({
  key: 'fixture-' + id,
  version: 'projects/123/secrets/' + id + '/versions/1',
})
export function toolsFor(id: string) {
  if (id === 'exa') return ['web_search_exa', 'web_fetch_exa', 'agent_run', 'agent_run_status']
  if (id === 'firecrawl')
    return ['firecrawl_search', 'firecrawl_scrape', 'firecrawl_map', 'firecrawl_crawl']
  if (id === 'parallel')
    return [
      'web_search',
      'web_fetch',
      'web_research',
      'web_decisions',
      'find_verticals',
      'search_vertical',
      'image_search',
    ]
  if (id === 'context') return ['search', 'scrape', 'answer', 'map', 'usage', 'enrich']
  if (id === 'perplexity')
    return [
      'perplexity_search',
      'perplexity_context',
      'perplexity_ask',
      'perplexity_reason',
      'perplexity_research',
    ]
  throw Error('Unknown provider')
}

export function simulation(scope = 'sample') {
  const cfg = read(root + 'configs/live.example.json')
  const clientConfig = { model: 'm1' }
  Object.assign(cfg, {
    projectId: 'project1',
    clientId: 'client1',
    modelId: 'm1',
    clientVersion: 'v1',
    reviewedToolDigest: toolReviewDigest(
      clientConfig,
      providers.map(({ id }) => ({
        provider: id,
        serverId: id,
        serverUpdated: 1,
        schemaDigest: hash(
          toolsFor(id)
            .toSorted((a, b) => a.localeCompare(b))
            .map((name) => ({ name })),
        ),
      })),
    ),
    scope,
    maxSessions: scope === 'sample' ? 15 : 100,
  })
  for (const { id } of providers)
    cfg.environments[id] = {
      environmentId: 'env_' + id,
      tier: 'fixture',
      tools: toolsFor(id),
      connection: { version: fixtureKey(id).version, serverId: id, updatedAt: 1 },
    }
  const records: any = {},
    keys = new Map<string, any>(),
    wire: any[] = []
  const mode = { dropOnce: false, changeServer: false, truncated: false, extraServer: false }
  const request: Request = async (path, body, key) => {
    const verb = body ? 'post' : 'get'
    wire.push({ path, verb, body, key })
    const tail = path.replace('/projects/project1/', '')
    if (path === '/projects') return { items: [{ id: cfg.projectId, visibility: 'private' }] }
    if (key && keys.has(key)) return keys.get(key)
    if (tail === 'clients/client1') return { id: 'client1', config: clientConfig }
    if (tail === 'servers')
      return {
        items: providers.map((p) => ({
          id: p.id,
          projectId: cfg.projectId,
          useOAuth: false,
          updatedAt: 1,
          enabled: true,
          url: mode.changeServer ? 'https://wrong.example/' : p.url,
          transportType: 'http',
        })),
      }
    if (tail.startsWith('environments/')) {
      const env = tail.split('/')[1]
      if (tail.endsWith('/resolve'))
        return {
          hostId: 'client1',
          hostConfigId: 'v1',
          effectiveModelId: 'm1',
          effectiveServerIds: mode.extraServer ? ['unknown', 'extra'] : [env.slice(4)],
          environment: { id: env, revision: 1 },
        }
      return { projectId: 'project1', id: env, hostId: 'client1', archived: false }
    }
    if (tail.endsWith('/tools')) {
      const tools = toolsFor(tail.split('/')[1])
      return { items: tools.map((name) => ({ name })) }
    }
    if (body && key) {
      assert(key.length === 64)
      const id = 'id' + keys.size
      const item: any = { ...body, id, projectId: 'project1' }
      if (tail.endsWith('/runs')) {
        item.goalId = tail.split('/')[1]
        item.funding = { total: 5 }
        item.status = 'running'
      }
      keys.set(key, item)
      records[id] = item
      if (mode.dropOnce && tail.endsWith('/runs')) {
        mode.dropOnce = false
        throw Error('lost response')
      }
      return item
    }
    if (tail.startsWith('goal-runs/')) {
      const run = records[tail.split('/')[1]]
      if (tail.includes('/sessions?'))
        return {
          items: providers.toReversed().map(({ id }) => ({
            id: run.id + '_' + id,
            projectId: 'project1',
            runId: run.id,
            goalId: run.goalId,
            chatSessionId: 'runtime-' + run.id + '_' + id,
            toolCallCount: 2,
            outcome: 'succeeded',
          })),
        }
      return {
        ...run,
        status: 'completed',
        summary: { total: 5 },
        frozenGoal: { goal: records[run.goalId].goal },
      }
    }
    if (tail.startsWith('/chat-sessions/')) {
      const id = tail.split('/')[2].split('?')[0]
      assert(!id.startsWith('runtime-'), 'Use the document ID for transcript and trace reads')
      if (tail.includes('/trace?'))
        return {
          sessionId: id,
          turnCount: 1,
          turns: [
            {
              promptIndex: 0,
              startedAt: 100,
              endedAt: 1234,
              usage: { inputTokens: 200, outputTokens: 50 },
            },
          ],
        }
      const second = tail.includes('afterMessageIndex=1')
      return {
        sessionId: id,
        chatSessionId: 'runtime-' + id,
        projectId: 'project1',
        modelId: 'm1',
        environmentId: 'env_' + id.split('_')[1],
        messageCount: 2,
        messages: second
          ? [{ index: 1, role: 'assistant', content: 'Mock response', truncated: mode.truncated }]
          : [{ index: 0, role: 'user', content: 'Mock request' }],
        nextMessageIndex: second ? undefined : 1,
      }
    }
    const got = records[tail.split('/').at(-1)!]
    assert(got, 'Unhandled path ' + tail)
    return got
  }
  return { cfg, mode, request, wire, keys }
}
