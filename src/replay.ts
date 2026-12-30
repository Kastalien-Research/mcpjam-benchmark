import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { hash, digest, protocol, providers, tasks, save, read, plan, type Task } from './plan.ts'
import { score, report, blank, emptyMetrics, type Review, type Metrics } from './score.ts'
import { readState, sanitize } from './swarm.ts'
import { renderGrader } from './grader.ts'
import { renderResults } from './results.ts'

// Some MCP tools send the actual page as an embedded JSON resource. Expose
// its evidence to the reviewer, with the same redaction as ordinary results.
// Never follow a resource URI or carry opaque binary data into the packet.
function reviewResource(resource: any) {
  if (resource.mimeType === 'application/json') {
    try {
      const json = JSON.parse(Buffer.from(resource.blob, 'base64').toString('utf8'))
      return { type: 'resource', data: mask(sanitize(json), false) }
    } catch {
      return { type: 'resource', data: '[Unreadable JSON resource]' }
    }
  }
  return { type: 'resource', data: '[Binary resource omitted]' }
}

function mask(value: any, decode = true): any {
  if (typeof value === 'string')
    return value
      .replace(
        /\b(?:web_search_exa|web_fetch_exa|agent_run(?:_[\w-]+)?|alexandria_library_\w+|people_company_\w+|jobs_search|shopping_search|firecrawl_\w+|perplexity_\w+|search_vertical|find_verticals|web_decisions|web_search|web_fetch|web_research|image_search)\b/gi,
        '[tool]',
      )
      .replace(
        /\b(?:exa(?:\.ai)?|firecrawl(?:\.dev)?|(?:mcp\.)?parallel\.ai|(?:api\.)?perplexity(?:\.ai)?|context\.dev)\b/gi,
        '[provider]',
      )
  if (Array.isArray(value))
    return value.filter((p) => p?.type !== 'reasoning').map((p) => mask(p, decode))
  if (value?.type === 'resource' && typeof value.resource?.blob === 'string')
    return decode
      ? reviewResource(value.resource)
      : { type: 'resource', data: '[Nested binary resource omitted]' }
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !/(server|provider|model|metadata|^_meta|account|sessionId)/i.test(key))
        .map(([k, v]) => [
          k,
          (/^tool_?name$/i.test(k) || (k === 'name' && value.type === 'tool_call')) &&
          typeof v === 'string'
            ? '[tool]'
            : mask(v, decode),
        ]),
    )
  return value
}
const expected = (cfg: any) => plan(cfg.scope, cfg.sampleIds).length * providers.length

export function prepare(cfg: any, dir: string) {
  const state = readState(cfg, dir)
  assert.equal(state.digest, digest)
  const local = dir + '/private-map.json'
  const old = existsSync(local) ? read(local) : null
  const salt = old?.salt ?? randomBytes(24).toString('hex')
  const packets: any[] = [],
    mapping: any[] = []
  for (const row of plan(cfg.scope, cfg.sampleIds))
    for (const p of providers) {
      const key = row.id + '-' + p.id
      const file = dir + '/sessions/' + key + '.json'
      if (!existsSync(file)) continue
      const r = read(file)
      assert(
        r.task === row.id &&
          r.provider === p.id &&
          r.runId === read(dir + '/launch/' + row.id + '.json').id,
        'Session mismatch',
      )
      const task = tasks.find((t) => t.id === row.id)!
      const id = hash([salt, r.session, key]).slice(0, 14)
      const review = blank(
        task,
        id,
        r.needsAudit || r.canceled || r.truncated || r.outcome !== 'succeeded'
          ? 'ungraded'
          : 'completed',
      )
      if (r.truncated)
        review.notes = 'Incomplete messages. Resolve with the full session export before grading.'
      else if (r.needsAudit)
        review.notes =
          'Check browser availability, tool permissions and setup completeness against the approved protocol.'
      else if (r.canceled)
        review.notes = 'Canceled by the operator. Check the attempt before assigning a status.'
      else if (r.outcome !== 'succeeded')
        review.notes = 'Check runner state and distinguish an invalid start from a server failure.'
      const messages = r.messages.map((m: any) => ({ role: m.role, content: mask(m.content) }))
      packets.push({ id, task, messages, review })
      mapping.push({
        id,
        provider: p.id,
        task: row.id,
        metrics: r.metrics,
        truncated: r.truncated,
        rawDigest: hash(r),
      })
    }
  assert(mapping.length, 'No live session transcripts available')
  const packetDigest = hash([state.fingerprint, mapping])
  if (old)
    assert(
      old.packetDigest === packetDigest,
      'Evidence changed since review. Archive the prior reviews, private map and billing file before regenerating.',
    )
  save(local, { packetDigest, salt, mapping })
  save(
    dir + '/grade.html',
    renderGrader(
      packets.toSorted((a, b) => a.id.localeCompare(b.id)),
      packetDigest,
    ),
  )
  const metricsFile = dir + '/accounting.json'
  if (!existsSync(metricsFile))
    save(metricsFile, {
      digest: packetDigest,
      records: mapping.map((r) => ({
        id: r.id,
        task: r.task,
        provider: r.provider,
        ...r.metrics,
        basis: '',
      })),
    })
  return { packets: mapping.length, missing: expected(cfg) - mapping.length }
}

export function publishLocal(summary: any, dir: string) {
  save(dir + '/summary.json', summary)
  save(dir + '/index.html', renderResults(summary))
  for (const [i, p] of providers.entries()) {
    save(
      dir + '/' + (summary.source === 'synthetic' ? 'example-' + (i + 1) : p.id) + '.html',
      renderResults(summary, p.id),
    )
  }
}
export function replay(cfg: any, dir: string, file: string) {
  const map = read(dir + '/private-map.json'),
    graded = read(file),
    accounting = read(dir + '/accounting.json')
  const state = readState(cfg, dir)
  assert(
    state.digest === digest &&
      map.packetDigest === hash([state.fingerprint, map.mapping]) &&
      graded.digest === map.packetDigest &&
      accounting.digest === map.packetDigest,
    'Batch mismatch',
  )
  assert(
    graded.reviews.length === map.mapping.length && accounting.records.length === map.mapping.length,
    'Missing rows',
  )
  const rows = map.mapping.map((v: any) => {
    const task = tasks.find((t) => t.id === v.task)!
    assert(
      hash(read(dir + '/sessions/' + v.task + '-' + v.provider + '.json')) === v.rawDigest,
      'Evidence changed since grading',
    )
    const review: Review = graded.reviews.find((r: any) => r.id === v.id)
    const bill = accounting.records.find((r: any) => r.id === v.id)
    assert(
      review && bill && bill.provider === v.provider && bill.task === v.task,
      'Unknown review or bill',
    )
    assert(
      !v.truncated || review.status === 'ungraded',
      'Truncated sessions need a full record before scoring',
    )
    const m = emptyMetrics()
    for (const k of Object.keys(m) as (keyof Metrics)[]) {
      m[k] = bill[k]
      if (bill[k] !== v.metrics[k])
        assert(bill.basis?.trim(), 'Document the source of any manual metric or price')
    }
    return score(task, v.provider, review, m)
  })
  const summary = {
    ...report(rows, 'MCPJam Swarms', expected(cfg)),
    bank: digest,
    fingerprint: state.fingerprint,
  }
  publishLocal(summary, dir + '/report')
  const pairs = []
  for (const t of tasks.filter((t) => t.track === 'research')) {
    const eligible = rows
      .filter((r: any) => r.task === t.id && r.supported)
      .map((r: any) => r.id)
      .sort()
    for (let i = 0; i < eligible.length; i++)
      for (let j = i + 1; j < eligible.length; j++) {
        pairs.push({ task: t.id, left: eligible[i], right: eligible[j], choice: '', reason: '' })
      }
  }
  save(dir + '/report/preference-template.json', { digest: map.packetDigest, pairs })
  return summary
}

// Explicitly artificial labels, including one plausible near miss and one unsupported
// correct answer per task. This tests scoring mechanics, never provider performance.
export function rehearse(dir: string) {
  const rows = [],
    demonstrations: any[] = []
  for (const [i, t] of tasks.entries()) {
    for (const [j, p] of providers.entries()) {
      const n = (i + j) % 5
      const id = 'dry-' + i + '-' + j
      const r = blank(t, id, n === 4 ? 'timeout' : 'completed')
      const metrics = {
        ...emptyMetrics(),
        elapsedMs: protocol.tracks[t.track].seconds * 1000 * (n === 3 ? 1.5 : n === 4 ? 2 : 0.5),
        modelUSD: 0.01,
        serviceUSD: 0.001,
        calls: 1,
        inputTokens: 100,
        outputTokens: 20,
      }
      r.answerSet = [...t.expectedSet]
      for (const c of t.checks)
        r.checks[c.id] = {
          correct: true,
          supported: true,
          seen: true,
          evidence: 'Synthetic reference ' + c.sources.join(','),
        }
      if (n === 1) {
        r.materialError = true
        r.notes = t.nearMiss
        r.checks[t.checks[0].id].correct = false
        if (r.answerSet.length) r.answerSet.pop()
      }
      if (n === 2) r.checks[t.checks.find((c) => c.critical)!.id].supported = false
      if (n === 4) r.notes = 'Synthetic timeout'
      const row = score(t, p.id, r, metrics)
      assert(row.supported === (n === 0 || n === 3))
      assert(row.onTime === (n === 0))
      rows.push(row)
      if (n === 0 && protocol.samples.includes(t.id))
        demonstrations.push({
          id,
          task: t,
          messages: [
            { role: 'user', content: t.goal },
            {
              role: 'assistant',
              content:
                'FICTIONAL EXAMPLE FOR PRACTICE. ' +
                t.answer +
                ' ' +
                t.sources.map((s) => s.url).join(' '),
            },
          ],
          review: blank(t, id),
        })
    }
  }
  const summary = report(rows, 'synthetic', 100)
  publishLocal(summary, dir)
  save(dir + '/practice.html', renderGrader(demonstrations, 'synthetic-' + digest))
  return summary
}
