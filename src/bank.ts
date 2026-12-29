import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import type { Task } from './plan.ts'

// Import data only. Never run any code in a private handoff or unpack an archive.
export function readBank(path: string): Task[] {
  try {
    if (path.toLowerCase().endsWith('.zip')) {
      const filename = resolve(path)
      return ['support', 'market', 'product'].flatMap((persona) =>
        JSON.parse(
          execFileSync('unzip', ['-p', filename, 'hosted/cases/' + persona + '.json'], {
            stdio: ['ignore', 'pipe', 'ignore'],
            encoding: 'utf8',
            maxBuffer: 1_000_000,
            timeout: 10000,
          }),
        ),
      )
    }
    const data = readFileSync(path === '-' ? 0 : path, 'utf8')
    const start = '<!-- BEGIN PRIVATE CASES -->'
    const end = '<!-- END PRIVATE CASES -->'
    const raw = data.includes(start)
      ? data
          .split(start)[1]
          .split(end)[0]
          .trim()
          .replace(/^```json\s*/, '')
          .replace(/\s*```$/, '')
      : data
    return JSON.parse(raw)
  } catch {
    throw Error(
      'Cannot read case data. Supply the private laptop note, the original hosted ZIP (requires unzip), or a JSON array.',
    )
  }
}

export function install(root: string, bank: Task[], validate: (bank: Task[]) => void) {
  validate(bank)
  const path = root + '.local/bank.json'
  mkdirSync(root + '.local', { recursive: true, mode: 0o700 })
  const data = JSON.stringify(bank) + '\n'
  if (existsSync(path)) {
    assert(
      readFileSync(path, 'utf8') === data,
      'A different bank already exists. Preserve it and use a fresh checkout.',
    )
    return 'already installed'
  }
  writeFileSync(path, data, { flag: 'wx', mode: 0o600 })
  return 'installed'
}
