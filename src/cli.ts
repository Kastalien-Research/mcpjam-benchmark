import { doctor, secretManager } from './credentials.ts'
import { requireBank, bankLabel } from './plan.ts'
import { restore } from './restore.ts'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { root, read, save, providers, tasks, protocol, digest, validate, plan } from './plan.ts'
import { renderReview } from './review.ts'
import { rehearse, prepare, replay } from './replay.ts'
import { api, inventory, connect, inspect, stage, launch, collect } from './swarm.ts'
import { setTimeout as delay } from 'node:timers/promises'
const [command = 'help', arg] = process.argv.slice(2)
async function main() {
  validate()
  const config = root + '.local/live.json'
  if (command === 'doctor')
    return {
      ...doctor(existsSync(config) ? read(config).gcpProject : undefined),
      bank: bankLabel,
      config: existsSync(config),
      digest,
    }
  if (['stage', 'launch', 'watch', 'collect', 'restore', 'prepare', 'score'].includes(command))
    requireBank()
  if (command === 'plan') {
    const dir = root + 'runs/plan/'
    save(dir + 'manifest.json', {
      bank: bankLabel,
      digest,
      protocol,
      providers,
      goals: plan(),
      sample: plan('sample'),
    })
    save(dir + 'review.html', renderReview(tasks, providers, protocol, digest))
    return {
      bank: bankLabel,
      digest,
      cases: tasks.length,
      checks: tasks.flatMap((t) => t.checks).length,
      planned: plan().length * providers.length,
      started: 0,
    }
  }
  if (command === 'rehearse') {
    const r = rehearse(root + 'runs/synthetic')
    return { source: r.source, rows: r.recorded, liveSessions: 0, location: 'runs/synthetic/index.html' }
  }
  if (command === 'help')
    return 'Offline: doctor | plan | rehearse | restore EXPORT.jsonl | prepare | score REVIEWS.json. Cloud: check-keys | projects | inventory | connect PROVIDER --create/--refresh | inspect | stage --create | launch RUN-COUNT-BATCH | collect | watch. See README.md.'
  const cfg = existsSync(config) ? read(config) : undefined
  const secrets = () => secretManager(cfg?.gcpProject)
  const cloud = () => api(secrets().platform())
  if (command === 'check-keys') return { versions: secrets().check() }
  if (command === 'projects') return inventory(cloud())
  assert(cfg, 'Set up .local/live.json using configs/live.example.json')
  if (command === 'connect') {
    const option = process.argv[4]
    assert(
      process.argv.length === 5 && ['--create', '--refresh'].includes(option),
      'Use connect PROVIDER --create or --refresh',
    )
    assert(
      providers.some((p) => p.id === arg) && cfg.environments?.[arg],
      'Choose a configured provider',
    )
    const { connection, ...result } = await connect(
      cfg.projectId,
      arg,
      cloud(),
      secrets().provider,
      option === '--refresh',
    )
    if (connection) {
      cfg.environments[arg].connection = connection
      delete cfg.reviewedReadOnlyTools
      cfg.reviewedToolDigest = ''
      save(config, cfg)
    }
    return { ...result, credentialUpdated: !!connection }
  }
  assert(/^[\w-]+$/.test(cfg.batch) && ['full', 'sample'].includes(cfg.scope), 'Invalid batch or scope')
  const dir = root + 'runs/live/' + cfg.batch
  if (command === 'inventory') return inventory(cloud(), cfg.projectId)
  if (command === 'inspect') return inspect(cfg, cloud(), secrets().provider)
  if (command === 'stage') {
    assert.equal(arg, '--create', 'Staging writes to MCPJam. Use stage --create')
    return stage(cfg, cloud(), dir, secrets().provider)
  }
  if (command === 'launch') return launch(cfg, cloud(), dir, arg, secrets().provider)
  if (command === 'collect' || command === 'watch') {
    const request = cloud()
    for (;;) {
      const status = await collect(cfg, request, dir)
      if (command === 'collect' || !Object.values(status).includes('running')) return status
      console.log(status)
      await delay(30000)
    }
  }
  if (command === 'restore') {
    assert(arg, 'Pass the full session JSONL path')
    return restore(cfg, dir, resolve(arg))
  }
  if (command === 'prepare') return prepare(cfg, dir)
  if (command === 'score') {
    assert(arg, 'Pass the completed grading JSON path')
    const r = replay(cfg, dir, resolve(arg))
    return { recorded: r.recorded, missing: r.missing, output: dir + '/report/index.html' }
  }
  throw Error('Unknown command. Run node src/cli.ts help')
}
main()
  .then((v) => console.log(JSON.stringify(v, null, 2)))
  .catch((e) => {
    console.error('Stopped:', e.message)
    process.exitCode = 1
  })
