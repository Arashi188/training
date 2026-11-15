/**
 * Seed academic structure into Supabase: programmes, units, academic sessions.
 *
 * docs/SETUP.md section 7 claims the content seed covers programmes/units, but
 * scripts/seed-content.ts only handles site settings + short courses. This
 * script fills that gap from the prospectus data in src/data/programmes.ts,
 * which is the same source the public pages render.
 *
 * Idempotent: programme upserts on slug; unit upserts on code (first programme
 * wins, because the prospectus reuses some codes across programmes); sessions
 * are inserted only when a session of that name is missing.
 *
 * Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment
 * (server-side only; see docs/SETUP.md section 2). Usage:
 *   npx tsx scripts/seed-academics.ts
 */
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'
import { programmes, type ProgrammeLevel } from '../src/data/programmes'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}
const supabase = createClient(url, key)

// The prospectus says "doctoral"; the database enum says 'phd'.
function dbLevel(level: ProgrammeLevel): string {
  return level === 'doctoral' ? 'phd' : level
}

function semestersOf(p: Programme): number | null {
  const m = /(\d+)\s*semesters?/i.exec(p.duration)
  if (m) return Number(m[1])
  if (p.curriculum?.length) return p.curriculum.length
  return null
}

type Programme = (typeof programmes)[number]

const SESSIONS = [
  { name: '2026/2027 First Semester', semester: 1, start_date: '2026-09-07', end_date: '2026-12-18', is_current: true },
  { name: '2026/2027 Second Semester', semester: 2, start_date: '2027-01-11', end_date: '2027-04-30', is_current: false },
]

async function main() {
  // 1. Programmes
  let seededProgrammes = 0
  const idBySlug = new Map<string, string>()
  for (const p of programmes) {
    const { data, error } = await supabase
      .from('programmes')
      .upsert({
        slug: p.slug,
        name: p.name,
        level: dbLevel(p.level),
        semesters: semestersOf(p),
        mode: null,
      }, { onConflict: 'slug' })
      .select('id, slug')
      .single()
    if (error) { console.error('programme', p.slug, error.message); continue }
    idBySlug.set(p.slug, data.id)
    seededProgrammes++
  }
  console.log(`Seeded programmes: ${seededProgrammes}/${programmes.length}`)

  // 2. Units (curriculum terms, or categories when the prospectus lists those)
  let seededUnits = 0, skippedUnits = 0
  for (const p of programmes) {
    const programmeId = idBySlug.get(p.slug)
    if (!programmeId) continue
    const blocks: { label: string; courses: [string, string, number][] }[] = [
      ...(p.curriculum ?? []),
      ...(p.categories ?? []),
    ]
    for (const block of blocks) {
      const semMatch = /semester\s*(\d+)/i.exec(block.label)
      const semester = semMatch ? Number(semMatch[1]) : null
      for (const [code, title, credits] of block.courses) {
        const { error } = await supabase.from('units').upsert({
          code,
          title,
          programme_id: programmeId,
          level: dbLevel(p.level),
          semester,
          credit_units: credits,
        }, { onConflict: 'code', ignoreDuplicates: true })
        if (error) { console.error('unit', code, error.message); continue }
        seededUnits++
      }
    }
  }
  console.log(`Seeded units: ${seededUnits} (conflicts skipped: counted as inserted-or-existing)`)

  // 3. Academic sessions (no unique constraint on name, so check-then-insert)
  let seededSessions = 0
  const { data: existing } = await supabase.from('academic_sessions').select('name')
  const have = new Set((existing ?? []).map((s) => s.name))
  for (const s of SESSIONS) {
    if (have.has(s.name)) continue
    const { error } = await supabase.from('academic_sessions').insert(s)
    if (error) { console.error('session', s.name, error.message); continue }
    seededSessions++
  }
  console.log(`Seeded sessions: ${seededSessions} (already present: ${SESSIONS.length - seededSessions})`)

  console.log('Done.')
}

main().catch((e) => { console.error(e); process.exit(1) })
