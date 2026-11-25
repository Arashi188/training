// Minimal offline queue for progress/quiz/study writes.
// Stores pending mutations in localStorage and retries when back online.

export type QueuedWrite = { id: string; kind: 'lesson_progress' | 'quiz_attempt' | 'study_day' | 'reflection_note'; payload: any; createdAt: string }

const KEY = 'lumen:sync:queue'
const EVT = 'cct:sync-queue-changed'

function emit() {
  try { window.dispatchEvent(new Event(EVT)) } catch {}
}

export function readQueue(): QueuedWrite[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
}
export function enqueue(item: Omit<QueuedWrite, 'id' | 'createdAt'>) {
  const q = readQueue()
  q.push({ ...item, id: `q_${Math.random().toString(36).slice(2, 10)}`, createdAt: new Date().toISOString() })
  try { localStorage.setItem(KEY, JSON.stringify(q)) } catch {}
  emit()
}
export function clearQueue(ids: string[]) {
  const q = readQueue().filter(i => !ids.includes(i.id))
  try { localStorage.setItem(KEY, JSON.stringify(q)) } catch {}
  emit()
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

export function subscribeQueue(cb: () => void) {
  const h = () => cb()
  window.addEventListener(EVT, h)
  window.addEventListener('storage', h)
  window.addEventListener('online', h)
  return () => { window.removeEventListener(EVT, h); window.removeEventListener('storage', h); window.removeEventListener('online', h) }
}

export function startQueueAutoRetry(handler: (item: QueuedWrite) => Promise<void>, intervalMs = 15000) {
  let running = false
  const run = async () => {
    if (running) return
    running = true
    try { await flushQueue(handler) } finally { running = false }
  }
  const onOnline = () => { void run() }
  window.addEventListener('online', onOnline)
  const t = window.setInterval(() => { void run() }, intervalMs)
  void run()
  return () => { window.removeEventListener('online', onOnline); window.clearInterval(t) }
}
