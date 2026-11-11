// Minimal offline queue for progress/quiz/study writes (Phase 4).
// Stores pending mutations in localStorage and retries when back online.
// NOTE: Full integration with backend repositories is required for production sync.

export type QueuedWrite = { id: string; kind: 'lesson_progress' | 'quiz_attempt' | 'study_day'; payload: any; createdAt: string }

const KEY = 'lumen:sync:queue'

export function readQueue(): QueuedWrite[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
}
export function enqueue(item: Omit<QueuedWrite, 'id' | 'createdAt'>) {
  const q = readQueue()
  q.push({ ...item, id: `q_${Math.random().toString(36).slice(2,10)}`, createdAt: new Date().toISOString() })
  try { localStorage.setItem(KEY, JSON.stringify(q)) } catch {}
}
export function clearQueue(ids: string[]) {
  const q = readQueue().filter(i => !ids.includes(i.id))
  try { localStorage.setItem(KEY, JSON.stringify(q)) } catch {}
}
export async function flushQueue(handler: (item: QueuedWrite) => Promise<void>) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return
  const q = readQueue()
  const done: string[] = []
  for (const item of q) {
    try { await handler(item); done.push(item.id) } catch { /* keep for retry */ }
  }
  if (done.length) clearQueue(done)
}
