import { practiceTasks } from './fixtures.ts'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export type Task = {
  id: string
  persona: string
  track: 'quick' | 'research'
  goal: string
  asOf: string
  answer: string
  sources: { url: string; title: string; locator: string }[]
  checks: { id: string; criterion: string; critical: boolean; sources: number[] }[]
  expectedSet: string[]
  nearMiss: string
  alternative: string
}
export type Provider = {
  id: string
  label: string
  url: string
  auth: string
  docs: string
  required: boolean
}
export const root = fileURLToPath(new URL('../', import.meta.url))
export const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'))
export function save(f: string, data: any) {
  mkdirSync(dirname(f), { recursive: true, mode: 0o700 })
  writeFileSync(f + '.tmp', typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n', {
    mode: 0o600,
  })
  renameSync(f + '.tmp', f)
}
export function hash(o: unknown) {
  return createHash('sha256')
    .update(
      JSON.stringify(o, (_, v) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? Object.fromEntries(
              Object.keys(v)
                .sort()
                .map((k) => [k, v[k]]),
            )
          : v,
      ),
    )
    .digest('hex')
}
export const protocol = read(root + 'configs/protocol.json')
export const providers: Provider[] = read(root + 'configs/providers.json')
// The original hosted v1 cases and scoring, pinned with the revised five-server roster.
export const expectedDigest = 'efdc7b8019b5800da5a0e166a963374db1e17e985f947c49f6dc7f6fa0e90fc7'
const bank = root + '.local/bank.json'
export const usingFixtures = !existsSync(bank)
export const tasks: Task[] = usingFixtures ? practiceTasks() : read(bank)
export const digest = hash({ protocol, providers, tasks })
export const bankLabel = usingFixtures
  ? 'synthetic practice'
  : digest === expectedDigest
    ? 'hosted v1'
    : 'local revision'
export function requireBank() {
  assert(
    !usingFixtures && !tasks.some((t) => t.goal.startsWith('[Synthetic practice]')),
    'Live operation blocked. Install the private case bank with npm run setup first.',
  )
}
export const present = (v: any) => typeof v === 'string' && v.trim() !== ''
export const textURL = (s: string) => {
  const u = new URL(s)
  return u.protocol === 'https:' && !u.username && !u.password
}
// Pin complete URLs, including the provider settings for monitoring and feedback.
const endpoints = new Map([
  ['exa', 'https://mcp.exa.ai/mcp'],
  ['firecrawl', 'https://mcp.firecrawl.dev/v2/mcp'],
  [
    'parallel',
    'https://mcp.parallel.ai/mcp?tools=web_search,web_fetch,web_research,web_decisions,find_verticals,search_vertical,image_search',
  ],
  ['context', 'https://mcp.context.dev/mcp?read_only=true'],
  ['perplexity', 'https://api.perplexity.ai/mcp'],
])
export function checkEndpoint(p: Pick<Provider, 'id' | 'url'>) {
  assert(endpoints.has(p.id) && p.url === endpoints.get(p.id), 'Unexpected hosted endpoint ' + p.id)
}
export function validate(bank = tasks, servers = providers) {
  assert.equal(bank.length, 20)
  assert.equal(new Set(bank.map((t) => t.id)).size, 20)
  assert.equal(new Set(bank.map((t) => t.goal)).size, 20)
  assert.deepEqual(
    servers.map((p) => p.id),
    [...endpoints.keys()],
    'Unexpected hosted roster',
  )
  servers.forEach(checkEndpoint)
  for (const [persona, a, b] of [
    ['support', 4, 3],
    ['market', 3, 4],
    ['product', 3, 3],
  ] as const) {
    assert.equal(bank.filter((t) => t.persona === persona && t.track === 'quick').length, a)
    assert.equal(bank.filter((t) => t.persona === persona && t.track === 'research').length, b)
  }
  for (const t of bank) {
    const deep = t.track === 'research'
    assert(/^[SMP]0[1-7]$/.test(t.id) && t.id[0] === t.persona[0].toUpperCase(), t.id)
    assert(
      [t.goal, t.answer, t.nearMiss, t.alternative].every(present) &&
        t.goal.length < 940 &&
        /^\d{4}-\d\d-\d\d$/.test(t.asOf),
      t.id,
    )
    assert(
      t.sources.length >= (deep ? 2 : 1) &&
        t.sources.every((s) => textURL(s.url) && present(s.title) && present(s.locator)),
      t.id,
    )
    assert(t.checks.filter((c) => c.critical).length >= (deep ? 3 : 2), t.id)
    assert.equal(t.checks.length, new Set(t.checks.map((c) => c.id)).size)
    for (const c of t.checks)
      assert(
        /^c\d+$/.test(c.id) &&
          present(c.criterion) &&
          typeof c.critical === 'boolean' &&
          c.sources.length &&
          c.sources.every((i) => Number.isInteger(i) && !!t.sources[i - 1]),
        t.id + ' invalid rubric',
      )
    assert(t.expectedSet.every(present) && new Set(t.expectedSet).size === t.expectedSet.length, t.id)
  }
  assert(
    protocol.samples.length === 3 &&
      protocol.samples.every((id: string) => bank.some((t) => t.id === id)),
  )
}
export function plan(scope = 'full', sampleIds?: string[]) {
  assert(['sample', 'full'].includes(scope))
  if (sampleIds !== undefined) {
    assert(
      scope === 'sample' &&
        Array.isArray(sampleIds) &&
        sampleIds.length > 0 &&
        new Set(sampleIds).size === sampleIds.length &&
        sampleIds.every((id) => protocol.samples.includes(id)),
      'Choose unique IDs from the sample only',
    )
  }
  const selected = tasks.filter((t) => scope === 'full' || protocol.samples.includes(t.id))
  // Interleave the personas. Rotate environment order within each goal, without assuming
  // that a hosted scheduler will execute simultaneous targets in that order.
  const ordered = selected.toSorted(
    (a, b) => a.id.slice(1).localeCompare(b.id.slice(1)) || a.id.localeCompare(b.id),
  )
  const rows = ordered.map((t, i) => ({
    id: t.id,
    persona: t.persona,
    track: t.track,
    goal: t.goal + ' Use information available as of ' + t.asOf + '.',
    maxTurns: protocol.tracks[t.track].maxTurns,
    iterations: 1,
    order: providers.map((_, j) => providers[(i + j) % providers.length].id),
  }))
  // Selecting a smaller batch keeps the original sample's environment rotation.
  return sampleIds ? rows.filter((row) => sampleIds.includes(row.id)) : rows
}
export function createGoal(
  row: ReturnType<typeof plan>[number],
  personaId: string,
  swarmId: string,
  env: any,
) {
  return {
    name: 'Hosted search ' + row.id,
    goal: row.goal,
    personaId,
    swarmId,
    environmentIds: row.order.map((id) => env[id].environmentId),
    iterations: row.iterations,
    maxTurns: row.maxTurns,
    judge: { enabled: true, autoRun: true },
  }
}
