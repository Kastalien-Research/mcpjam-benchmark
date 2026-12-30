// Ingest a locally downloaded complete session export without persisting signed URLs.
// Each JSONL record must identify the exact session. Never match by row number.
import assert from 'node:assert/strict'
import { existsSync, createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { providers, plan, hash, read, save } from './plan.ts'
import { readState, sanitize } from './swarm.ts'

export async function restore(cfg: any, dir: string, path: string) {
  const state = readState(cfg, dir)
  assert(
    !existsSync(dir + '/private-map.json'),
    'Archive the old grading packet and private map before changing evidence.',
  )
  const runtime = new Map<string, string>()
  const missing = new Map<string, { file: string; record: any }>()
  for (const row of plan(cfg.scope, cfg.sampleIds))
    for (const p of providers) {
      const file = dir + '/sessions/' + row.id + '-' + p.id + '.json'
      if (!existsSync(file)) continue
      const record = read(file)
      if (!record.truncated) continue
      assert(
        record.runId === read(dir + '/launch/' + row.id + '.json').id &&
          record.provider === p.id &&
          record.task === row.id,
      )
      assert(record.session && !missing.has(record.session))
      missing.set(record.session, { file, record })
      assert(record.runtimeKey && !runtime.has(record.runtimeKey), 'Duplicate runtime key')
      runtime.set(record.runtimeKey, record.session)
    }
  const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity })
  const found = new Map<string, any>()
  for await (const line of lines) {
    if (!line.trim()) continue
    const row = JSON.parse(line)
    const documentId = row.sessionId ?? row.session?.id
    const id = documentId ?? runtime.get(row.chatSessionId)
    assert(
      typeof documentId === 'string' || typeof row.chatSessionId === 'string',
      'Export must include sessionId or chatSessionId',
    )
    if (!id) continue
    const target = missing.get(id)
    if (!target) continue
    assert(
      !row.chatSessionId || row.chatSessionId === target.record.runtimeKey,
      'Mismatched export identity',
    )
    assert(
      !found.has(id) && !row.truncated && !row.transcriptUnavailable,
      'Duplicate or incomplete export',
    )
    assert(!row.projectId || row.projectId === cfg.projectId, 'Export project mismatch')
    // Full session exports put identity and completeness on nested records.
    assert(row.session?.complete !== false, 'Incomplete exported session')
    const source = row.source
    if (source?.targetId != null)
      assert(source.targetId === 'environment:' + target.record.environmentId, 'Export target mismatch')
    if (source?.goalRunId != null)
      assert(source.goalRunId === target.record.runId, 'Export run mismatch')
    if (source?.goalId != null)
      assert(source.goalId === state.goals[target.record.task], 'Export goal mismatch')
    assert(
      !row.environmentId ||
        state.stack.some(
          (x: any) => x.provider === target.record.provider && x.environmentId === row.environmentId,
        ),
      'Export environment mismatch',
    )
    assert(!row.goalRunId || row.goalRunId === target.record.runId, 'Export run mismatch')
    assert(
      Array.isArray(row.messages) &&
        row.messages.length > 0 &&
        row.messages.length >= target.record.messages.length,
      'Short export',
    )
    for (const count of [row.messageCount, row.session?.messageCount])
      if (count != null) assert(count === row.messages.length, 'Export count mismatch')
    const messages = row.messages.map((m: any, index: number) => {
      assert(
        m.role && !m.truncated && (m.content != null || m.parts != null),
        'Invalid exported message',
      )
      return { index, role: m.role, content: m.content ?? m.parts }
    })
    assert(
      messages.some((m: any) => m.role === 'assistant'),
      'No assistant output in export',
    )
    found.set(id, {
      ...target.record,
      messages: sanitize(messages),
      truncated: false,
      exportDigest: hash(row),
      partialDigest: hash(target.record),
    })
  }
  assert(found.size, 'No matching truncated sessions in this export')
  for (const [id, entry] of found) save(missing.get(id)!.file, entry)
  return { restored: found.size, stillTruncated: missing.size - found.size }
}
