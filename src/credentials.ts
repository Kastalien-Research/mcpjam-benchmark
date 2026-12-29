import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

type Lookup = (args: string[]) => string
const lookup: Lookup = (args) =>
  execFileSync('gcloud', args, {
    encoding: 'utf8',
    timeout: 25000,
    stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, CLOUDSDK_CORE_DISABLE_PROMPTS: '1' },
  })

// Only cloud commands resolve credentials. Never log CLI output or shell out with a key.
export function mcpjamKey(env: NodeJS.ProcessEnv = process.env, access: Lookup = lookup) {
  if (env.MCPJAM_API_KEY) return env.MCPJAM_API_KEY.trim()
  const project = env.MCPJAM_GCP_PROJECT,
    name = env.MCPJAM_GCP_SECRET
  assert(project && name, 'Set MCPJAM_API_KEY or both MCPJAM_GCP_PROJECT and MCPJAM_GCP_SECRET')
  return readSecret(project, name, access)
}

// Only the explicit connection command reads a provider key. Never fall back to the platform key.
export function providerKey(id: string, env: NodeJS.ProcessEnv = process.env, access: Lookup = lookup) {
  assert(id === 'parallel' || id === 'perplexity', 'Unsupported provider credential')
  const project = env.MCPJAM_GCP_PROJECT
  assert(project, 'Set MCPJAM_GCP_PROJECT to the provider Secret Manager project')
  const name = id.toUpperCase() + '_API_KEY'
  assert(env.MCPJAM_GCP_SECRET !== name, 'Use a separate MCPJam platform credential')
  const key = readSecret(project, name, access)
  assert(key && !/\s/.test(key) && !key.startsWith('sk_'), 'Invalid provider credential')
  return key
}

function readSecret(project: string, name: string, access: Lookup) {
  assert(
    /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project) && /^[A-Za-z0-9_-]{1,255}$/.test(name),
    'Invalid Google project ID or secret name',
  )
  try {
    return access([
      'secrets',
      'versions',
      'access',
      'latest',
      '--project=' + project,
      '--secret=' + name,
      '--quiet',
    ]).trim()
  } catch {
    throw Error('Could not load the credential. Check gcloud login, project and secret permissions.')
  }
}
export function doctor(env: NodeJS.ProcessEnv = process.env) {
  let gcloud = false
  try {
    lookup(['--version'])
    gcloud = true
  } catch {}
  return {
    node: process.versions.node,
    gcloud,
    credentialSource: env.MCPJAM_API_KEY
      ? 'environment'
      : env.MCPJAM_GCP_PROJECT && env.MCPJAM_GCP_SECRET
        ? 'Secret Manager selected'
        : 'unconfigured',
    authenticationTested: false,
  }
}
