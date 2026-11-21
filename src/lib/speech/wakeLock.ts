export type WakeLockHandle = {
  release: () => Promise<void>
}

export async function requestWakeLock(): Promise<WakeLockHandle | null> {
  try {
    const nav: any = typeof navigator !== 'undefined' ? navigator : null
    if (!nav?.wakeLock?.request) return null
    const sentinel = await nav.wakeLock.request('screen')
    return {
      release: async () => { try { await sentinel.release() } catch {} },
    }
  } catch {
    return null
  }
}
