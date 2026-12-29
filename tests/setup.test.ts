import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, statSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { install, readBank } from '../src/bank.ts'
import { practiceTasks } from '../src/fixtures.ts'
import { validate, root, usingFixtures } from '../src/plan.ts'
import { secretManager } from '../src/credentials.ts'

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

const secretNames = [
  'MCPJAM_API_KEY',
  'EXA_API_KEY',
  'FIRECRAWL_API_KEY',
  'PARALLEL_API_KEY',
  'CONTEXT_DEV_API_KEY',
  'PERPLEXITY_API_KEY',
]
const mockSecret = (name: string, value: string, version = '1') =>
  JSON.stringify({
    name: 'projects/123456789/secrets/' + name + '/versions/' + version,
    payload: { data: Buffer.from(value).toString('base64url') },
  })

test('only Google Cloud supplies credentials, including when raw key variables exist', () => {
  const calls: string[] = []
  const env = Object.fromEntries(secretNames.map((n) => [n, 'ignored']))
  const manager = secretManager('sample-project', env, (args) => {
    const name = args[5].slice('--secret='.length)
    assert.deepEqual(args, [
      'secrets',
      'versions',
      'access',
      'latest',
      '--project=sample-project',
      '--secret=' + name,
      '--format=json',
      '--quiet',
    ])
    calls.push(name)
    return mockSecret(name, name === 'MCPJAM_API_KEY' ? 'sk_cloud\n' : 'provider-' + name)
  })
  assert.equal(calls.length, 0)
  assert.equal(manager.platform(), 'sk_cloud')
  for (const [i, id] of ['exa', 'firecrawl', 'parallel', 'context', 'perplexity'].entries()) {
    const expected = secretNames[i + 1]
    assert.deepEqual(manager.provider(id), {
      key: 'provider-' + expected,
      version: 'projects/123456789/secrets/' + expected + '/versions/1',
    })
  }
  assert.deepEqual(calls, secretNames)
  assert.deepEqual(manager.check(), Object.fromEntries(secretNames.map((n) => [n, '1'])))
  assert.deepEqual(calls, [...secretNames, ...secretNames])
})

test('invalid projects, aliases, collisions and arbitrary provider names cannot trigger lookup', () => {
  const forbid = () => assert.fail('unexpected credential access')
  assert.throws(() => secretManager(undefined, { MCPJAM_API_KEY: 'sk_ignored' }, forbid), /gcpProject/)
  assert.throws(() => secretManager('invalid project', {}, forbid), /project ID/)
  assert.throws(
    () => secretManager('test-project', { MCPJAM_GCP_PROJECT: 'other-project' }, forbid),
    /differs/,
  )
  for (const name of [...secretNames.slice(1), 'bad name']) {
    assert.throws(() => secretManager('test-project', { MCPJAM_GCP_SECRET: name }, forbid), /separate/)
  }
  const manager = secretManager(undefined, { MCPJAM_GCP_PROJECT: 'sample-project' }, forbid)
  for (const name of ['unknown', 'constructor', '__proto__', 'mcpjam'])
    assert.throws(() => manager.provider(name), /Unsupported/)
})

test('secret lookup failures and malformed responses never include secret material', () => {
  const env = { MCPJAM_GCP_PROJECT: 'sample-project', MCPJAM_GCP_SECRET: 'SAMPLE_PLATFORM' }
  for (const result of [
    () => {
      throw Error('sensitive output')
    },
    () => 'sensitive output',
    () => mockSecret('SAMPLE_PLATFORM', 'sensitive'),
    () => mockSecret('OTHER_NAME', 'sk_sensitive'),
    () => mockSecret('SAMPLE_PLATFORM', 'sk_sensitive', 'latest'),
    () => mockSecret('SAMPLE_PLATFORM', 'sk_sensitive\nextra'),
  ])
    assert.throws(
      () => secretManager(undefined, env, result).platform(),
      (e) => /SAMPLE_PLATFORM/.test(String(e)) && !String(e).includes('sensitive'),
    )
  for (const value of ['sk_sensitive', '', 'sensitive\nbad']) {
    assert.throws(
      () => secretManager(undefined, env, () => mockSecret('EXA_API_KEY', value)).provider('exa'),
      (e) => /EXA_API_KEY/.test(String(e)) && !String(e).includes('sensitive'),
    )
  }
  assert.equal(
    secretManager(undefined, env, () => mockSecret('SAMPLE_PLATFORM', 'sk_fake')).platform(),
    'sk_fake',
  )
})
