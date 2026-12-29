import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

type Lookup = (args: string[]) => string
const lookup: Lookup = (args) =>
  execFileSync('gcloud', args, {
    encoding: 'utf8',
    timeout: 25000,
    stdio: ['ignore', 'pipe', 'ignore'],
    env: {
      ...process.env,
      CLOUDSDK_CORE_DISABLE_PROMPTS: '1',
      CLOUDSDK_CORE_DISABLE_FILE_LOGGING: 'true',
      CLOUDSDK_CORE_LOG_HTTP: 'false',
    },
  })

const providers = new Map([
  ['exa', 'EXA_API_KEY'],
  ['firecrawl', 'FIRECRAWL_API_KEY'],
  ['parallel', 'PARALLEL_API_KEY'],
  ['context', 'CONTEXT_DEV_API_KEY'],
  ['perplexity', 'PERPLEXITY_API_KEY'],
])

export type ProviderKey = (id: string) => { key: string; version: string }

// Access the value and its immutable version together. Never propagate CLI output or JSON errors.
export function secretManager(
  localProject?: string,
  env: NodeJS.ProcessEnv = process.env,
  access: Lookup = lookup,
) {
  const project = localProject || env.MCPJAM_GCP_PROJECT
  const platformName = env.MCPJAM_GCP_SECRET ?? 'MCPJAM_API_KEY'
  assert(
    project && /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project),
    'Set gcpProject in .local/live.json or MCPJAM_GCP_PROJECT to a Google Cloud project ID',
  )
  assert(
    !env.MCPJAM_GCP_PROJECT || env.MCPJAM_GCP_PROJECT === project,
    'MCPJAM_GCP_PROJECT differs from the configured gcpProject',
  )
  assert(
    /^[A-Za-z0-9_-]{1,255}$/.test(platformName) && ![...providers.values()].includes(platformName),
    'Choose a separate MCPJam secret name',
  )

  function read(name: string) {
    try {
      const { name: version, payload } = JSON.parse(
        access([
          'secrets',
          'versions',
          'access',
          'latest',
          '--project=' + project,
          '--secret=' + name,
          '--format=json',
          '--quiet',
        ]),
      )
      if (typeof version !== 'string' || typeof payload?.data !== 'string') throw Error()
      const resource = /^projects\/\d+\/secrets\/([A-Za-z0-9_-]+)\/versions\/([1-9]\d*)$/.exec(version)
      const key = Buffer.from(payload.data, 'base64').toString('utf8').trim()
      if (
        resource?.[1] !== name ||
        !/^[!-~]+$/.test(key) ||
        key.startsWith('sk_') !== (name === platformName)
      )
        throw Error()
      return { key, version }
    } catch {
      throw Error(
        'Could not load a valid ' +
          name +
          ' from Secret Manager. Check gcloud login, project, access and latest version.',
      )
    }
  }

  const provider: ProviderKey = (id) => {
    const name = providers.get(id)
    assert(name, 'Unsupported provider credential')
    return read(name)
  }
  return {
    platform: () => read(platformName).key,
    provider,
    check: () =>
      Object.fromEntries(
        [platformName, ...providers.values()].map((name) => [
          name,
          read(name).version.split('/').at(-1),
        ]),
      ),
  }
}

export function doctor(localProject?: string, env: NodeJS.ProcessEnv = process.env) {
  let gcloud = false
  try {
    lookup(['--version'])
    gcloud = true
  } catch {}
  return {
    node: process.versions.node,
    gcloud,
    credentialSource: 'Google Cloud Secret Manager',
    projectConfigured: !!(localProject || env.MCPJAM_GCP_PROJECT),
    authenticationTested: false,
  }
}
