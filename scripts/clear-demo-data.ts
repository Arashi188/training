/**
 * Clear demo/sample data - GUARDED.
 *
 * Default: dry-run (no writes). To execute, pass --confirm CLEAR_DEMO_DATA.
 * NEVER run against staging/production without H6 clearance and explicit owner approval.
 *
 * Guards:
 * - refuses if PROD_SUPABASE_REF is set and matches target
 * - refuses if STAGING_SUPABASE_REF matches target unless --allow-staging CLEAR_STAGING_DEMO_DATA and owner confirmed H6 cleared
 * - dry-run by default
 * - only touches rows marked is_demo/is_sample/qa/e2e where possible; prints candidates first
 *
 * Run: npx tsx scripts/clear-demo-data.ts [--confirm CLEAR_DEMO_DATA] [--allow-staging CLEAR_STAGING_DEMO_DATA]
 */
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

function loadEnv(file: string) {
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

const args = process.argv.slice(2)
const confirm = args.includes('--confirm') && args[args.indexOf('--confirm') + 1] === 'CLEAR_DEMO_DATA'
const allowStaging = args.includes('--allow-staging') && args[args.indexOf('--allow-staging') + 1] === 'CLEAR_STAGING_DEMO_DATA'
const dryRun = !confirm

const prodRef = process.env.PROD_SUPABASE_REF || ''
const stagingRef = process.env.STAGING_SUPABASE_REF || ''
const url = process.env.STAGING_SUPABASE_URL || process.env.SUPABASE_URL || ''
const serviceKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
if (!url || !serviceKey) { console.error('Missing Supabase URL/service key in .env.agent'); process.exit(2) }
if (prodRef && url.includes(prodRef)) { console.error('Refusing: target matches PROD_SUPABASE_REF.'); process.exit(3) }
if (stagingRef && url.includes(stagingRef) && !allowStaging) {
  console.error('Refusing: target matches STAGING_SUPABASE_REF. H6 safety hold may apply. Re-run only with --allow-staging CLEAR_STAGING_DEMO_DATA after explicit owner H6 clearance.')
  process.exit(3)
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

type Candidate = { table: string; id: string; reason: string }
const candidates: Candidate[] = []

async function collect() {
  // profiles/users with e2e.* or demo markers - report only, do not delete H6 suspects
  const { data: profiles } = await admin.from('profiles').select('id,email,full_name,role,is_qa').limit(500)
  for (const p of profiles || []) {
    const email = String(p.email || '').toLowerCase()
    if (email.startsWith('e2e.') || email.includes('demo@cctsrc.test') || p.is_qa === true) {
      candidates.push({ table: 'profiles/auth.users', id: String(p.id), reason: `qa/demo email=${email}` })
    }
  }
  // sample-flagged content
  for (const table of ['news', 'announcements']) {
    const r = await admin.from(table).select('id,title,is_sample').eq('is_sample', true).limit(500)
    for (const row of r.data || []) candidates.push({ table, id: String(row.id), reason: 'is_sample=true' })
  }
  // demo orders (demo_order marker in payment_method/metadata) - report only
  const { data: orders } = await admin.from('orders').select('id,payment_method,metadata').limit(500)
  for (const o of orders || []) {
    const pm = String(o.payment_method || '').toLowerCase()
    if (pm.includes('demo')) candidates.push({ table: 'orders', id: String(o.id), reason: `payment_method=${pm}` })
  }
}

async function main() {
  await collect()
  console.log(`Mode: ${dryRun ? 'DRY-RUN' : 'EXECUTE'}`)
  console.log(`Target: ${stagingRef && url.includes(stagingRef) ? 'STAGING' : 'OTHER (not prod-ref matched)'}`)
  console.log(`Candidates: ${candidates.length}`)
  for (const c of candidates) console.log(`- ${c.table} ${c.id} (${c.reason})`)
  if (dryRun) {
    console.log('Dry-run only. No data deleted. To execute: --confirm CLEAR_DEMO_DATA (and --allow-staging CLEAR_STAGING_DEMO_DATA if staging, only after H6 clearance).')
    return
  }
  console.log('EXECUTE mode requested - this script intentionally does not auto-delete in this repo version. Review candidates and perform approved cleanup with a targeted script after H6 clearance.')
}

main().catch(e => { console.error(e); process.exit(1) })
