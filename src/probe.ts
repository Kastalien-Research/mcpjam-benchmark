// Anonymous discovery only by default. Explicit --smoke also asks a public
// question using the hosted provider. No model or benchmark case is involved.
import { providers, validate } from './plan.ts'
import { pathToFileURL } from 'node:url'
export async function probe(p: { id: string; url: string }, send = fetch, smoke = false) {
  const u = new URL(p.url)
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash)
    throw Error('Expected plain HTTPS endpoint')
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  }
  const version = '2025-11-25'
  let stage = 'initialize'
  async function rpc(method: string, params: any, id?: number) {
    stage = method
    const r = await send(p.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      signal: AbortSignal.timeout(13000),
      redirect: 'manual',
    })
    if (!r.ok) {
      await r.body?.cancel()
      throw Error('HTTP ' + r.status)
    }
    if (r.headers.has('mcp-session-id')) headers['mcp-session-id'] = r.headers.get('mcp-session-id')!
    if (!id) {
      await r.body?.cancel()
      return
    }
    const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader()
    let buf = ''
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (value) buf += value
        if (buf.length > 3_000_000) throw Error('large response')
        const entries = r.headers.get('content-type')?.includes('text/event-stream')
          ? buf
              .split(/\r?\n/)
              .filter((l) => l.startsWith('data:'))
              .map((l) => l.slice(5))
          : [buf]
        for (const entry of entries) {
          let msg
          try {
            msg = JSON.parse(entry)
          } catch {
            continue
          }
          if (msg.id !== id) continue
          if (msg.error) throw Error('RPC ' + Number(msg.error.code))
          if (msg.result) return msg.result
        }
        if (done) throw Error('invalid response')
      }
    } finally {
      await reader.cancel().catch(() => {})
    }
  }
  try {
    const info = await rpc(
      'initialize',
      {
        protocolVersion: version,
        capabilities: {},
        clientInfo: { name: 'hosted-search-discovery', version: '0.1.0' },
      },
      1,
    )
    headers['mcp-protocol-version'] = info.protocolVersion
    await rpc('notifications/initialized', {})
    const tools: string[] = []
    let cursor
    for (let n = 0; n < 10; n++) {
      const result = await rpc('tools/list', cursor ? { cursor } : {}, 2 + n)
      tools.push(...result.tools.map((t: any) => t.name))
      cursor = result.nextCursor
      if (!cursor) break
    }
    if (smoke) {
      // Fixed public canary, outside the benchmark. Never use a scenario or a credential here.
      const query = 'W3C CSS Grid Layout specification'
      const objective = 'Locate the official CSS Grid Layout specification published by W3C.'
      const calls: Record<string, [string, any]> = {
        exa: ['web_search_exa', { query, objective, numResults: 2 }],
        firecrawl: ['firecrawl_search', { query, objective, limit: 2 }],
        parallel: ['web_search', { objective, search_queries: [query] }],
        context: ['search', { query, limit: 2 }],
      }
      if (!calls[p.id]) return { provider: p.id, status: 'discovery only', tools }
      const [name, args] = calls[p.id]
      if (!tools.includes(name)) return { provider: p.id, status: 'missing search tool', tools }
      const result = await rpc('tools/call', { name, arguments: args }, 20)
      const data = JSON.stringify([result.content, result.structuredContent])
      return {
        provider: p.id,
        stage,
        tool: name,
        status: result.isError ? 'tool error' : 'response',
        containsURL: /https?:\/\//i.test(data),
        containsW3C: /w3\.org/i.test(data),
      }
    }
    return {
      provider: p.id,
      status: 'discovered',
      protocol: info.protocolVersion,
      tools,
      truncated: !!cursor,
    }
  } catch (e: any) {
    return {
      provider: p.id,
      stage,
      status: /^(HTTP \d+|RPC -?\d+|large response|invalid response)$/.test(e.message)
        ? e.message
        : e.name === 'TimeoutError'
          ? 'timeout'
          : e.cause?.code || 'transport error',
    }
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  validate()
  const smoke = process.argv[2] === '--smoke'
  console.log(
    JSON.stringify(
      await Promise.all(
        providers
          .filter((p: any) => !smoke || p.id !== 'ninelayer')
          .map((p: any) => probe(p, fetch, smoke)),
      ),
      null,
      2,
    ),
  )
}
