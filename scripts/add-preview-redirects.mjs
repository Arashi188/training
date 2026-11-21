/**
 * Add Vercel PREVIEW redirect URL patterns to the staging Supabase Auth config.
 * Additive and idempotent: never removes existing redirect URLs.
 * Refuses to run if STAGING_SUPABASE_REF equals PROD_SUPABASE_REF.
 *
 * Run: node scripts/add-preview-redirects.mjs [--list]
 */
import fs from 'node:fs'

function loadEnv(file) {
  const p = file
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

const ref = process.env.STAGING_SUPABASE_REF
const token = process.env.SUPABASE_ACCESS_TOKEN
const prodRef = process.env.PROD_SUPABASE_REF || ''
if (!ref || !token) { console.error('Missing STAGING_SUPABASE_REF / SUPABASE_ACCESS_TOKEN'); process.exit(2) }
if (prodRef && ref === prodRef) { console.error('Refusing: STAGING_SUPABASE_REF matches PROD_SUPABASE_REF'); process.exit(3) }

const base = `https://api.supabase.com/v1/projects/${ref}/config/auth`
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

const res = await fetch(base, { headers })
if (!res.ok) { console.error(`GET auth config failed status=${res.status}`); process.exit(1) }
const current = await res.json()
const list = String(current.uri_allow_list || '').split(/\s*[,]+\s*/).filter(Boolean)

const wanted = [
  'https://*.vercel.app/**',
  'https://training-*.vercel.app/**',
  'http://localhost:4173/**',
  'http://localhost:5173/**',
]
for (const u of wanted) if (!list.includes(u)) list.push(u)

if (process.argv.includes('--list')) {
  console.log(JSON.stringify(list, null, 2))
  process.exit(0)
}

const patch = await fetch(base, {
  method: 'PATCH',
  headers,
  body: JSON.stringify({ uri_allow_list: list.join(',') }),
})
const text = await patch.text()
if (!patch.ok) {
  console.error(`PATCH auth config failed status=${patch.status}`)
  console.error(text.slice(0, 500))
  process.exit(1)
}
const after = JSON.parse(text)
const applied = String(after.uri_allow_list || '').split(/\s*[,]+\s*/).filter(Boolean)
console.log(`REDIRECTS_OK status=${patch.status} count=${applied.length}`)
for (const u of applied) console.log(`- ${u}`)
