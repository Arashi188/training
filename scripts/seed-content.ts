/**
 * Seed programmes, units, short courses (from src/data/courses.ts), coupons, news, and site_settings into Supabase.
 * Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment (server-side only).
 *
 * Usage:
 *   npx tsx scripts/seed-content.ts
 *
 * NOTE: This is a scaffold. Review and adapt to your final schema/IDs before running.
 */
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'
import { courses } from '../src/data/courses'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}
const supabase = createClient(url, key)

async function main() {
  console.log('Seeding site_settings...')
  await supabase.from('site_settings').upsert([
    { key: 'announcement_bar', value: { text: 'CCTSRC — training and formation for ministry and chaplaincy.', enabled: true } },
    { key: 'contact', value: { email: 'info@cctsrc.org', phone: '', whatsapp: '' } },
    { key: 'faq', value: { items: [{ q: 'How do I apply?', a: 'Use the Admissions application form and acknowledge the Official Notice.' }] } },
  ], { onConflict: 'key' })

  console.log('Seeding short courses (basic upsert by slug)...')
  for (const c of courses as any[]) {
    const { data: courseRow, error } = await supabase.from('courses').upsert({
      slug: c.slug,
      title: c.title,
      subtitle: c.subtitle,
      description: c.description,
      category: c.category,
      level: c.level,
      price_ngn: c.priceNGN ?? c.price ?? 0,
      instructor: c.instructor,
      tags: c.tags ?? [],
      outcomes: c.outcomes ?? [],
      is_published: true,
      popularity: c.popularity ?? 0,
    }, { onConflict: 'slug' }).select().single()
    if (error) { console.error('course', c.slug, error.message); continue }
    // Chapters/lessons seeding requires mapping to chapter/lesson tables and blocks jsonb.
    // Implement full migration from src/data/courses.ts structure as needed.
    console.log('  seeded course', c.slug, courseRow?.id)
  }

  console.log('Done (scaffold). Extend to seed programmes, units, coupons, news, chapters/lessons fully.')
}

main().catch((e) => { console.error(e); process.exit(1) })
