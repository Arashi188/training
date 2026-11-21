import { useEffect, useState } from 'react'
import { CloudOff, RefreshCw } from 'lucide-react'
import { readQueue, startQueueAutoRetry, subscribeQueue, type QueuedWrite } from '../lib/offlineQueue'

export function SyncQueueIndicator({ handler }: { handler?: (item: QueuedWrite) => Promise<void> }) {
  const [count, setCount] = useState(() => (typeof window === 'undefined' ? 0 : readQueue().length))

  useEffect(() => {
    const update = () => setCount(readQueue().length)
    update()
    return subscribeQueue(update)
  }, [])

  useEffect(() => {
    if (!handler) return
    return startQueueAutoRetry(handler, 15000)
  }, [handler])

  if (count <= 0) return null
  return (
    <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs text-amber-800" role="status" aria-live="polite">
      <CloudOff size={14} />
      <span>Not yet synced ({count})</span>
      <RefreshCw size={12} className="animate-spin" />
    </div>
  )
}
