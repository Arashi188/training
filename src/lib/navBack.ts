import { useEffect, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Which area of the app a Back control is allowed to move around in.
 *
 * - `site`  -> public site + learner account pages
 * - `admin` -> the admin panel only
 *
 * Back never crosses the boundary: from the admin panel you can never be sent
 * out to the public homepage, and from the homepage you can never be thrown
 * into the admin panel.
 */
export type NavScope = 'site' | 'admin'

type Entry = { path: string; key: string }

const MAX_ENTRIES = 60
const entries: Entry[] = []
/** Index of the entry the user is currently on. */
let cursor = -1

/** Bumped whenever the trail changes so Back controls can re-render. */
let version = 0
const listeners = new Set<() => void>()

function bump(): void {
  version += 1
  listeners.forEach((l) => l())
}

export function subscribeNav(fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export function getNavVersion(): number {
  return version
}

export const isAdminPath = (path: string) => path === '/admin' || path.startsWith('/admin/')

const inScope = (path: string, scope: NavScope) => (scope === 'admin' ? isAdminPath(path) : !isAdminPath(path))

/**
 * Records the page the user landed on.
 *
 * A navigation that reuses a known history key (browser back / forward) moves
 * the cursor to that entry instead of growing the trail. Landing back on the
 * entry the cursor already points at (a Back click truncated the trail first)
 * adopts the new key in place, so the pages that were "ahead" stay dropped and
 * the next Back press moves further back instead of bouncing forward again.
 */
export function recordVisit(pathname: string, key?: string): void {
  if (!pathname) return
  const k = key ?? ''

  if (k) {
    const known = entries.findIndex((e) => e.key && e.key === k)
    if (known >= 0) {
      const moved = cursor !== known
      cursor = known
      if (moved) bump()
      return
    }
  }

  // Unknown key: a fresh push — drop anything that was "ahead" of the cursor.
  if (cursor >= 0) {
    if (entries.length > cursor + 1) entries.length = cursor + 1
  }

  const current = entries[cursor]
  if (current && current.path === pathname) {
    // Same page re-entered (Back navigation): keep the position, adopt the key.
    if (k && current.key !== k) {
      current.key = k
      bump()
    }
    return
  }

  entries.push({ path: pathname, key: k })
  cursor = entries.length - 1
  while (entries.length > MAX_ENTRIES) {
    entries.shift()
    cursor -= 1
  }
  bump()
}

/** Previous page inside `scope`, with its trail index, or `null` if there is none. */
export function findPrevious(scope: NavScope, current: string): { path: string; index: number } | null {
  const here = entries[cursor]
  const from = here && here.path === current ? cursor - 1 : Math.min(cursor, entries.length - 1)
  for (let i = from; i >= 0; i--) {
    const path = entries[i].path
    if (path === current || !inScope(path, scope)) continue
    return { path, index: i }
  }
  return null
}

/** Convenience wrapper returning just the destination path. */
export function previousInScope(scope: NavScope, current: string): string | null {
  return findPrevious(scope, current)?.path ?? null
}

/**
 * Drops the current page and everything after `index`, so the subsequent
 * navigation behaves like a real pop: the destination becomes the live entry
 * and nothing "ahead" of it can be returned to.
 */
export function truncateToIndex(index: number): void {
  if (index < 0 || index >= entries.length) return
  entries.length = index + 1
  cursor = index
  bump()
}

/** Test-only: reset the in-memory trail. */
export function resetNavTrail(): void {
  entries.length = 0
  cursor = -1
  bump()
}

/** Re-renders the caller whenever the trail changes (visibility/target of Back). */
export function useNavVersion(): number {
  return useSyncExternalStore(subscribeNav, getNavVersion, getNavVersion)
}

/** Records every route change for the layout it is mounted in. */
export function useRecordNav(): void {
  const location = useLocation()
  useEffect(() => {
    recordVisit(location.pathname, location.key)
  }, [location.pathname, location.key])
}
