import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Exercises the shipped worker (public/sw.js) directly: its source is read
// from disk and executed with stubbed `self` / `caches` / `fetch` globals, so
// the real registration + fetch strategy runs under test. This guards the
// regression that once forced admins to Ctrl+F5: a cache-first navigation
// handler pinning an old index.html (and its old JS bundle) forever.
const swSource = readFileSync(resolve(__dirname, '../../public/sw.js'), 'utf8')

type Handler = (event: any) => void

function loadWorker(opts: {
  match?: (req: any) => Promise<any>
  keys?: () => Promise<string[]>
} = {}) {
  const listeners = new Map<string, Handler>()
  const selfStub = {
    location: { origin: 'https://example.test' },
    addEventListener: (type: string, fn: Handler) => {
      listeners.set(type, fn)
    },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  }
  const puts: Array<{ req: any; res: any }> = []
  const deleted: string[] = []
  const addAll = vi.fn(async () => undefined)
  const put = vi.fn(async (req: any, res: any) => {
    puts.push({ req, res })
  })
  const cacheStub = {
    match: vi.fn(opts.match ?? (async () => null)),
    open: vi.fn(async () => ({ addAll, put })),
    keys: vi.fn(opts.keys ?? (async () => ['cctsrc-shell-v1'])),
    delete: vi.fn(async (key: string) => {
      deleted.push(key)
      return true
    }),
  }
  const fetchStub = vi.fn()
  // Run the exact bytes that ship in the build.
  new Function('self', 'caches', 'fetch', swSource)(selfStub, cacheStub, fetchStub)
  return { listeners, selfStub, cacheStub, fetchStub, puts, deleted, addAll }
}

function dispatchFetch(listeners: Map<string, Handler>, request: any) {
  let responded: Promise<any> | null = null
  const handler = listeners.get('fetch')
  if (!handler) throw new Error('fetch handler not registered')
  handler({ request, respondWith: (p: Promise<any>) => {
    responded = p
  } })
  return () => responded
}

/** Let background cache writes (open/put chains) settle. */
const flush = () => new Promise((r) => setTimeout(r, 0))

function okResponse() {
  return { ok: true, clone: vi.fn(() => ({ ok: true, copied: true })) }
}

const navigate = (path: string) => ({
  method: 'GET',
  mode: 'navigate',
  url: `https://example.test${path}`,
})

describe('service worker install/activate', () => {
  it('precaches the shell under the current cache name and skips waiting', async () => {
    const { listeners, selfStub, cacheStub, addAll } = loadWorker()
    let installed: Promise<any> | null = null
    listeners.get('install')!({ waitUntil: (p: Promise<any>) => {
      installed = p
    } })
    await installed
    expect(cacheStub.open).toHaveBeenCalledWith('cctsrc-shell-v2')
    expect(addAll).toHaveBeenCalledWith(['/', '/index.html', '/favicon.svg', '/manifest.webmanifest'])
    expect(selfStub.skipWaiting).toHaveBeenCalled()
  })

  it('purges caches from earlier deployments on activate', async () => {
    const { listeners, selfStub, cacheStub, deleted } = loadWorker({
      keys: async () => ['cctsrc-shell-v1', 'cctsrc-shell-v2', 'some-old-cache'],
    })
    let activated: Promise<any> | null = null
    listeners.get('activate')!({ waitUntil: (p: Promise<any>) => {
      activated = p
    } })
    await activated
    expect(deleted).toContain('cctsrc-shell-v1')
    expect(deleted).toContain('some-old-cache')
    expect(deleted).not.toContain('cctsrc-shell-v2')
    expect(cacheStub.keys).toHaveBeenCalled()
    expect(selfStub.clients.claim).toHaveBeenCalled()
  })
})

describe('service worker navigation strategy (no more Ctrl+F5)', () => {
  it('serves navigations network-first so every refresh sees the new build', async () => {
    const netRes = okResponse()
    const { listeners, fetchStub, puts } = loadWorker()
    fetchStub.mockResolvedValue(netRes)
    const responded = dispatchFetch(listeners, navigate('/admin'))
    await expect(responded()).resolves.toBe(netRes)
    expect(fetchStub).toHaveBeenCalledTimes(1)
    await flush()
    expect(puts).toHaveLength(1)
    expect(puts[0].res).toEqual({ ok: true, copied: true })
  })

  it('falls back to the cached page when offline', async () => {
    const cached = { ok: true, from: 'cache' }
    const { listeners, fetchStub } = loadWorker({
      match: async () => cached,
    })
    fetchStub.mockRejectedValue(new Error('offline'))
    const responded = dispatchFetch(listeners, navigate('/admin'))
    await expect(responded()).resolves.toBe(cached)
  })

  it('falls back to the precached index.html when the page was never cached', async () => {
    const shell = { ok: true, shell: true }
    const { listeners, fetchStub } = loadWorker({
      match: async (req: any) => (typeof req === 'string' && req === '/index.html' ? shell : null),
    })
    fetchStub.mockRejectedValue(new Error('offline'))
    const responded = dispatchFetch(listeners, navigate('/never-visited'))
    await expect(responded()).resolves.toBe(shell)
  })

  it('does not cache a failed navigation response', async () => {
    const bad = { ok: false, clone: vi.fn() }
    const { listeners, fetchStub, puts } = loadWorker()
    fetchStub.mockResolvedValue(bad)
    const responded = dispatchFetch(listeners, navigate('/admin'))
    await expect(responded()).resolves.toBe(bad)
    await flush()
    expect(puts).toHaveLength(0)
    expect(bad.clone).not.toHaveBeenCalled()
  })
})

describe('service worker asset and passthrough strategy', () => {
  it('serves hashed /assets/ bundles cache-first without hitting the network', async () => {
    const cached = { ok: true, asset: true }
    const { listeners, fetchStub } = loadWorker({ match: async () => cached })
    const responded = dispatchFetch(listeners, {
      method: 'GET',
      mode: 'no-cors',
      url: 'https://example.test/assets/index-Ab12Cd.js',
    })
    await expect(responded()).resolves.toBe(cached)
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('fetches a missing /assets/ bundle from the network and caches it', async () => {
    const netRes = okResponse()
    const { listeners, fetchStub, puts } = loadWorker()
    fetchStub.mockResolvedValue(netRes)
    const responded = dispatchFetch(listeners, {
      method: 'GET',
      mode: 'no-cors',
      url: 'https://example.test/assets/index-Ab12Cd.js',
    })
    await expect(responded()).resolves.toBe(netRes)
    await flush()
    expect(puts).toHaveLength(1)
  })

  it('serves other same-origin files stale-while-revalidate', async () => {
    const cached = { ok: true, manifest: true }
    const netRes = okResponse()
    const { listeners, fetchStub, puts } = loadWorker({ match: async () => cached })
    fetchStub.mockResolvedValue(netRes)
    const responded = dispatchFetch(listeners, {
      method: 'GET',
      mode: 'no-cors',
      url: 'https://example.test/manifest.webmanifest',
    })
    // Instant cached response...
    await expect(responded()).resolves.toBe(cached)
    // ...with the copy refreshed in the background.
    await flush()
    expect(fetchStub).toHaveBeenCalledTimes(1)
    expect(puts).toHaveLength(1)
  })

  it('leaves /sw.js, /api, cross-origin and non-GET requests untouched', () => {
    const cases = [
      { method: 'GET', mode: 'no-cors', url: 'https://example.test/sw.js' },
      { method: 'GET', mode: 'cors', url: 'https://example.test/api/courses' },
      { method: 'GET', mode: 'cors', url: 'https://cdn.example.com/lib.js' },
      { method: 'POST', mode: 'cors', url: 'https://example.test/anything' },
    ]
    for (const request of cases) {
      const { listeners } = loadWorker()
      const responded = dispatchFetch(listeners, request)
      expect(responded(), `should passthrough: ${request.url}`).toBeNull()
    }
  })
})
