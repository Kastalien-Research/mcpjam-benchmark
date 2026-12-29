import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, statSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { install, readBank } from '../src/bank.ts'
import { practiceTasks } from '../src/fixtures.ts'
import { validate, root, usingFixtures } from '../src/plan.ts'
import { mcpjamKey, providerKey } from '../src/credentials.ts'

test('synthetic cases cannot reach staging or launch from a clean checkout', () => {
  if (!usingFixtures) return
  for (const cmd of [
    ['stage', '--create'],
    ['launch', 'RUN-15-hosted-01'],
  ]) {
    const proc = spawnSync(process.execPath, ['src/cli.ts', ...cmd], {
      cwd: root,
      encoding: 'utf8',
      env: { PATH: process.env.PATH },
    })
    assert.equal(proc.status, 1)
    assert.match(proc.stderr, /Live operation blocked/)
  }
})

test('bank install validates and never overwrites different private data', () => {
  const dir = mkdtempSync(tmpdir() + '/benchmark-') + '/'
  try {
    const bank = practiceTasks()
    assert.throws(() => install(dir, bank.slice(1), validate))
    assert.equal(install(dir, bank, validate), 'installed')
    assert.equal(statSync(dir + '.local/bank.json').mode & 0o077, 0)
    assert.equal(install(dir, bank, validate), 'already installed')
    bank[0].goal += ' Changed.'
    assert.throws(() => install(dir, bank, validate), /different bank/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
test('read only designated case data from the local handoff and suppress malformed input in errors', () => {
  const dir = mkdtempSync(tmpdir() + '/benchmark-')
  const file = dir + '/handoff.md'
  try {
    const plain = practiceTasks()
    const data = JSON.stringify(plain)
    writeFileSync(
      file,
      'Private test\n<!-- BEGIN PRIVATE CASES -->\n```json\n' +
        data +
        '\n```\n<!-- END PRIVATE CASES -->',
    )
    assert.deepEqual(readBank(file), plain)
    writeFileSync(file, data)
    assert.deepEqual(readBank(file), plain)
    writeFileSync(file, '{"sensitive input":')
    assert.throws(
      () => readBank(file),
      (e) => !String(e).includes('sensitive input'),
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
test('cloud keys are loaded only from the selected source, with no secret in error output', () => {
  const opts = { MCPJAM_GCP_PROJECT: 'sample-project', MCPJAM_GCP_SECRET: 'EXAMPLE_SECRET' }
  let calls = 0
  const lookup = (args: string[]) => {
    calls++
    assert.deepEqual(args, [
      'secrets',
      'versions',
      'access',
      'latest',
      '--project=sample-project',
      '--secret=EXAMPLE_SECRET',
      '--quiet',
    ])
    return 'sample\n'
  }
  assert.equal(mcpjamKey({ ...opts, MCPJAM_API_KEY: 'direct' }, lookup), 'direct')
  assert.equal(calls, 0)
  assert.throws(() => mcpjamKey({ ...opts, MCPJAM_GCP_SECRET: 'not a name' }, lookup))
  assert.equal(mcpjamKey(opts, lookup), 'sample')
  assert.equal(calls, 1)
  assert.throws(
    () =>
      mcpjamKey(opts, () => {
        throw Error('sensitive output')
      }),
    (e) => !String(e).includes('sensitive output'),
  )
})

test('provider keys are distinct from the platform key and only come from fixed secret names', () => {
  const env = { MCPJAM_API_KEY: 'sk_platform', MCPJAM_GCP_PROJECT: 'sample-project' }
  const forbid = () => assert.fail('unexpected secret lookup')
  assert.throws(() => providerKey('unknown', env, forbid), /Unsupported/)
  assert.throws(() => providerKey('parallel', {}, forbid), /MCPJAM_GCP_PROJECT/)
  assert.throws(
    () => providerKey('parallel', { ...env, MCPJAM_GCP_SECRET: 'PARALLEL_API_KEY' }, forbid),
    /separate/,
  )
  for (const id of ['parallel', 'perplexity']) {
    assert.equal(
      providerKey(id, env, (args) => {
        assert(args.includes('--secret=' + id.toUpperCase() + '_API_KEY'))
        assert(args.includes('--project=sample-project'))
        return 'provider-fixture\n'
      }),
      'provider-fixture',
    )
    assert.throws(() => providerKey(id, env, () => env.MCPJAM_API_KEY), /Invalid/)
  }
})
