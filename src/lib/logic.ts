export type GradeScale = Record<string, number>

// Source: CCTSRC Prospectus 2025-2030 §3.12 — A 80-100 (4.0), B 70-79 (3.0),
// C 60-69 (2.0), D 50-59 (1.0), F below 50 (0.0). No E grade.
export const defaultGradeScale: GradeScale = { A: 4, B: 3, C: 2, D: 1, F: 0 }

export function letterAndPoints(total: number, scale: GradeScale = defaultGradeScale) {
  const t = Math.max(0, Math.min(100, total))
  let letter = 'F'
  if (t >= 80) letter = 'A'
  else if (t >= 70) letter = 'B'
  else if (t >= 60) letter = 'C'
  else if (t >= 50) letter = 'D'
  return { letter, points: scale[letter] ?? 0 }
}

export function computeTotal(ca: number, exam: number) {
  return Math.round((Number(ca || 0) + Number(exam || 0)) * 100) / 100
}

export function computeGpa(rows: { units: number; points: number }[]) {
  let pts = 0, units = 0
  for (const r of rows) { pts += (r.points || 0) * (r.units || 0); units += (r.units || 0) }
  return units ? Math.round((pts / units) * 100) / 100 : 0
}

export function generateApplicationRef(year = new Date().getFullYear(), rand = Math.random().toString(36).slice(2, 7)) {
  return `CCT-${year}-${rand.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0,5).padEnd(5,'0')}`
}

export function generateStudentId(year = new Date().getFullYear(), seq = 1) {
  return `CCT/${year}/${String(seq).padStart(4, '0')}`
}

export function canAccessCourse(params: { isPreview: boolean; purchased: boolean; enrolled: boolean; adminGrant?: boolean; signedIn: boolean }) {
  if (params.isPreview) return { allowed: true }
  if (!params.signedIn) return { allowed: false, reason: 'auth' as const }
  if (params.purchased || params.enrolled || params.adminGrant) return { allowed: true }
  return { allowed: false, reason: 'paywall' as const }
}

export function calcDiscount(subtotal: number, coupon: { kind: 'percent'|'flat'|'free'; value: number; min?: number } | null) {
  if (!coupon) return 0
  if (coupon.min && subtotal < coupon.min) return 0
  if (coupon.kind === 'percent') return Math.round(subtotal * coupon.value)
  if (coupon.kind === 'flat') return Math.min(subtotal, coupon.value)
  if (coupon.kind === 'free') return subtotal
  return 0
}

export function nextStreak(days: Record<string, { lessonsCompleted: number; studySeconds: number }>, todayKey: string) {
  // simple helper: count consecutive days ending today/yesterday with >=1 lesson or >=300s
  // reuse existing logic in app; provided for tests
  let current = 0
  const keys = new Set(Object.keys(days).filter(k => (days[k].lessonsCompleted>=1 || days[k].studySeconds>=300)))
  let d = new Date(todayKey)
  const fmt = (x: Date)=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`
  if (!keys.has(fmt(d))) { d.setDate(d.getDate()-1); if (!keys.has(fmt(d))) return 0 }
  while (keys.has(fmt(d))) { current++; d.setDate(d.getDate()-1) }
  return current
}
