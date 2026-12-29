import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmSync } from 'node:fs'
import { simulation } from './mock.ts'
import { stage, launch, collect } from '../src/swarm.ts'
import { prepare, replay } from '../src/replay.ts'
import { read, save, tasks } from '../src/plan.ts'
import { blank } from '../src/score.ts'

test('no changes with mixed tools or wrong endpoint and no launches without sign-off', async () => {
  const dir = mkdtempSync(tmpdir() + '/hosted-')
  try {
    const { cfg, mode, request, keys } = simulation()
    mode.extraServer = true
    await assert.rejects(() => stage(cfg, request, dir))
    mode.extraServer = false
    mode.changeServer = true
    await assert.rejects(() => stage(cfg, request, dir))
    assert.equal(keys.size, 0)
    mode.changeServer = false
    const info = await stage(cfg, request, dir)
    assert.equal(info.sessionsStarted, 0)
    await assert.rejects(() => launch(cfg, request, dir, 'RUN-15-hosted-01'))
    cfg.approvalReference = 'fixture'
    cfg.approvedFingerprint = info.fingerprint
    await assert.rejects(() => launch(cfg, request, dir, 'RUN-100-hosted-01'))
    cfg.clientVersion = 'v2'
    await assert.rejects(() => launch(cfg, request, dir, 'RUN-15-hosted-01'))
    assert.equal(keys.size, 7)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
test('mock cloud: stage, dropped launch reply, resume, paged collection, blind grade and offline replay', async () => {
  const dir = mkdtempSync(tmpdir() + '/hosted-')
  try {
    const { cfg, mode, request, keys } = simulation('full')
    const info = await stage(cfg, request, dir)
    cfg.approvalReference = 'mock'
    cfg.approvedFingerprint = info.fingerprint
    mode.dropOnce = true
    await assert.rejects(() => launch(cfg, request, dir, 'RUN-100-hosted-01'), /lost response/)
    const a = await launch(cfg, request, dir, 'RUN-100-hosted-01')
    const b = await launch(cfg, request, dir, 'RUN-100-hosted-01')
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
    const info = await stage(cfg, request, dir)
    cfg.approvalReference = 'fixture'
    cfg.approvedFingerprint = info.fingerprint
    mode.truncated = true
    await launch(cfg, request, dir, 'RUN-15-hosted-01')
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
    save(path, JSON.stringify({ ...row, sessionId: undefined, chatSessionId: session.runtimeKey }))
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
