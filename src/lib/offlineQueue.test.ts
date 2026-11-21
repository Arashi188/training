// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { enqueue, flushQueue, readQueue } from './offlineQueue'

describe('offlineQueue', () => {
  beforeEach(() => { localStorage.clear() })

  it('replays all queued kinds and clears successful items', async () => {
    enqueue({ kind: 'lesson_progress', payload: { course_id: 'c1', lesson_id: 'l1', completed: true } })
    enqueue({ kind: 'quiz_attempt', payload: { quiz_id: 'q1', selected_ids: ['a'], checked: true, correct: true } })
    enqueue({ kind: 'study_day', payload: { day: '2026-11-21', seconds: 30, lessons_completed: 1 } })
    expect(readQueue()).toHaveLength(3)

    const seen: string[] = []
    await flushQueue(async (item) => { seen.push(item.kind) })
    expect(seen.sort()).toEqual(['lesson_progress', 'quiz_attempt', 'study_day'])
    expect(readQueue()).toHaveLength(0)
  })

  it('keeps failed items for retry', async () => {
    enqueue({ kind: 'lesson_progress', payload: { course_id: 'c1', lesson_id: 'l1', completed: true } })
    await flushQueue(async () => { throw new Error('offline') })
    expect(readQueue()).toHaveLength(1)
  })
})
