import fs from 'node:fs'
import path from 'node:path'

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

const ref = process.env.STAGING_SUPABASE_REF || process.env.SUPABASE_PROJECT_REF
const token = process.env.SUPABASE_ACCESS_TOKEN
const prodRef = process.env.PROD_SUPABASE_REF || ''
const file = process.argv[2]
if (!file) { console.error('Usage: node scripts/apply-staging-sql.mjs <sql-file>'); process.exit(2) }
if (!ref || !token) { console.error('Missing STAGING_SUPABASE_REF/SUPABASE_PROJECT_REF or SUPABASE_ACCESS_TOKEN in env'); process.exit(2) }
if (prodRef && ref === prodRef) { console.error('Refusing: target matches PROD_SUPABASE_REF'); process.exit(3) }

const sql = fs.readFileSync(path.resolve(process.cwd(), file), 'utf8')
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ query: sql }),
})
const text = await res.text()
let body
try { body = JSON.parse(text) } catch { body = text }
if (!res.ok) {
  console.error(`APPLY_FAIL status=${res.status}`)
  // print safe error summary without secrets
  if (body && typeof body === 'object') console.error(JSON.stringify({ message: body.message, error: body.error, code: body.code }))
  else console.error(String(body).slice(0, 500))
  process.exit(1)
}
const rows = Array.isArray(body) ? body.length : null
console.log(`APPLY_OK status=${res.status} file=${file}${rows != null ? ` rows=${rows}` : ''}`)
