/**
 * Cleanup tagged QA data. Dry run by default; deletes only with --confirm.
 * MUST target staging by default; production cleanup only per approved release flow.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

function loadEnv(file) {
  const p = path.resolve(process.cwd(), file)
  if (!fs.existsSync(p)) return
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    const k = t.slice(0, i).trim()
    let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (!(k in process.env)) process.env[k] = v
  }
}
loadEnv('.env.agent')

const confirm = process.argv.includes('--confirm')
const prodRef = process.env.PROD_SUPABASE_REF
const url = process.env.STAGING_SUPABASE_URL || process.env.SUPABASE_URL
const key = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) { console.error('Missing Supabase URL/service key in env.'); process.exit(2) }
if (prodRef && url.includes(prodRef)) {
  console.error('Refusing to run generic cleanup against production. Use approved docs/PROD_RELEASE.md step 4 only.')
  process.exit(3)
}

const supabase = createClient(url, key, { auth: { persistSession: false } })

// Tagging convention: subject/title/name/body contains [QA] or is_qa=true where schema supports it.
// Extend with known QA artifacts as needed.
const plan = [
  { table: 'announcements', match: { ilike: ['title', '%QA%'] } },
  { table: 'student_requests', match: { ilike: ['subject', '%QA%'] } },
  { table: 'messages', match: { ilike: ['subject', '%QA%'] } },
]

console.log(confirm ? 'CONFIRM MODE: will delete matched QA rows' : 'DRY RUN (no deletes). Pass --confirm to delete.')
for (const p of plan) {
  const col = p.match.ilike[0], pat = p.match.ilike[1]
  const { data, error } = await supabase.from(p.table).select('*').ilike(col, pat)
  if (error) { console.log(`- ${p.table}: error ${error.message}`); continue }
  console.log(`- ${p.table}: matched ${(data||[]).length}`)
  if (confirm && (data||[]).length) {
    const ids = data.map(r=>r.id).filter(Boolean)
    if (ids.length) {
      const { error: delErr } = await supabase.from(p.table).delete().in('id', ids)
      if (delErr) console.log(`  delete error: ${delErr.message}`); else console.log(`  deleted ${ids.length}`)
    }
  }
}
console.log('Done.')
