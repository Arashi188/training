// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { SyncQueueIndicator } from './SyncQueueIndicator'

vi.mock('../lib/offlineQueue', () => {
  let items: any[] = [{ id: '1', kind: 'lesson_progress', payload: {}, createdAt: new Date().toISOString() }]
  const subs = new Set<() => void>()
  return {
    readQueue: () => items,
    subscribeQueue: (cb: () => void) => { subs.add(cb); return () => subs.delete(cb) },
    startQueueAutoRetry: vi.fn((handler: any) => { void handler; return () => {} }),
    __setItems: (next: any[]) => { items = next; subs.forEach(s => s()) },
  }
})

afterEach(() => cleanup())

describe('SyncQueueIndicator', () => {
  it('shows not yet synced indicator and starts auto-retry', async () => {
    const { startQueueAutoRetry } = await import('../lib/offlineQueue')
    const handler = vi.fn(async () => {})
    render(<SyncQueueIndicator handler={handler} />)
    expect(screen.getByText(/Not yet synced/i)).toBeTruthy()
    expect(startQueueAutoRetry).toHaveBeenCalled()
  })
})
