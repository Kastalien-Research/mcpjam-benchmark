import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { readBank, install } from './bank.ts'
import { root, validate, hash, providers, protocol, expectedDigest } from './plan.ts'
try {
  const path = process.argv[2]
  assert(
    path && process.argv.length === 3,
    'Usage: npm run setup -- /path/to/MCPJam-Laptop.md (or - for stdin)',
  )
  const bank = readBank(path)
  const digest = hash({ protocol, providers, tasks: bank })
  assert(
    digest === expectedDigest,
    'The protocol, roster or bank version differs from the reviewed draft.',
  )
  const state = install(root, bank, validate)
  const config = root + '.local/live.json'
  if (!existsSync(config))
    writeFileSync(config, readFileSync(root + 'configs/live.example.json'), { flag: 'wx', mode: 0o600 })
  console.log({
    state,
    digest,
    goals: bank.length,
    checks: bank.flatMap((t) => t.checks).length,
    liveSessions: 0,
  })
} catch (error: any) {
  console.error('Setup stopped:', error.message)
  process.exitCode = 1
}
