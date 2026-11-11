import type { DayActivity } from '../types'

export function todayKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function isCountedDay(a?: { lessonsCompleted: number; studySeconds: number }) {
  if (!a) return false
  return a.lessonsCompleted >= 1 || a.studySeconds >= 300
}

export function computeStreak(activity: DayActivity) {
  let current = 0
  let longest = 0
  // longest over all history
  const keys = Object.keys(activity).filter(k => isCountedDay(activity[k])).sort()
  let run = 0
  let prev: string | null = null
  for (const k of keys) {
    if (!prev) run = 1
    else {
      const d1 = new Date(prev)
      d1.setDate(d1.getDate() + 1)
      run = todayKey(d1) === k ? run + 1 : 1
    }
    if (run > longest) longest = run
    prev = k
  }
  // current streak ending today or yesterday
  const now = new Date()
  const t = todayKey(now)
  const y = new Date(now); y.setDate(y.getDate() - 1)
  const yk = todayKey(y)
  let anchor: string | null = isCountedDay(activity[t]) ? t : isCountedDay(activity[yk]) ? yk : null
  if (anchor) {
    const d = new Date(anchor)
    while (isCountedDay(activity[todayKey(d)])) {
      current++
      d.setDate(d.getDate() - 1)
    }
  }
  return { current, longest }
}

export function last7Days(activity: DayActivity) {
  const out: { key: string; label: string; seconds: number }[] = []
  const now = new Date()
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const key = todayKey(d)
    out.push({ key, label: d.toLocaleDateString('en-US', { weekday: 'short' }), seconds: activity[key]?.studySeconds ?? 0 })
  }
  return out
}
