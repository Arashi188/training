// v2 storage helpers (per-user keys managed by store/auth)
const memory = new Map<string, string>()

function getStore() {
  try {
    const t = '__lumen__'
    window.localStorage.setItem(t, '1')
    window.localStorage.removeItem(t)
    return window.localStorage
  } catch { return null }
}
const store = typeof window !== 'undefined' ? getStore() : null

export const storage = {
  get(key: string): string | null {
    if (store) { try { return store.getItem(key) } catch { return memory.get(key) ?? null } }
    return memory.get(key) ?? null
  },
  set(key: string, value: string) {
    if (store) { try { store.setItem(key, value); return } catch {} }
    memory.set(key, value)
  },
  remove(key: string) {
    if (store) { try { store.removeItem(key); return } catch {} }
    memory.delete(key)
  },
  keys(prefix: string): string[] {
    if (store) { try { const out:string[]=[]; for(let i=0;i<store.length;i++){const k=store.key(i); if(k&&k.startsWith(prefix)) out.push(k)} return out } catch { return [] } }
    return Array.from(memory.keys()).filter(k=>k.startsWith(prefix))
  }
}

export function readJSON<T>(key: string, fallback: T): T {
  const raw = storage.get(key)
  if (!raw) return fallback
  try { return JSON.parse(raw) as T } catch { return fallback }
}
export function writeJSON(key: string, val: any) { storage.set(key, JSON.stringify(val)) }
export const V2_PREFIX = 'lumen:v2'
