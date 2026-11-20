/**
 * bootstrap-production.ts
 *
 * Creates and bootstraps a NEW real production Supabase project (cctsrc-production).
 * Does nothing until the owner replies with the exact phrase: APPROVE PRODUCTION RELEASE
 *
 * Usage (after approval):
 *   APPROVE_PRODUCTION_RELEASE=1 npx tsx scripts/bootstrap-production.ts
 * or pass --approve="APPROVE PRODUCTION RELEASE" (see checks below).
 *
 * Safety:
 * - Never targets STAGING_SUPABASE_REF or existing project refs except the newly created prod ref.
 * - Never prints/logs secrets (tokens, db password, service role key, admin password).
 * - Writes sensitive outputs only to gitignored env files.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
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
loadEnv('.env.launch') // optional gitignored inputs for launch

function requireEnv(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`Missing required env: ${name}`)
  return v
}
function appendHumanAction(text: string) {
  fs.mkdirSync('docs', { recursive: true })
  const p = 'docs/HUMAN_ACTIONS.md'
  const prev = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '# Human Actions Required\n'
  if (!prev.includes(text)) fs.appendFileSync(p, `\n- ${text}\n`, 'utf8')
}

const approvalArg = process.argv.find(a => a.startsWith('--approve='))?.split('=').slice(1).join('=') || ''
const approved = process.env.APPROVE_PRODUCTION_RELEASE === '1' || approvalArg === 'APPROVE PRODUCTION RELEASE'
if (!approved) {
  console.log('STOP: owner approval required. Reply with exact phrase: APPROVE PRODUCTION RELEASE')
  console.log('Then run: npx tsx scripts/bootstrap-production.ts --approve="APPROVE PRODUCTION RELEASE"')
  process.exit(0)
}

const token = requireEnv('SUPABASE_ACCESS_TOKEN')
const stagingRef = process.env.STAGING_SUPABASE_REF || ''
const existingProdRef = process.env.PROD_SUPABASE_REF || ''
if (existingProdRef) {
  console.error('PROD_SUPABASE_REF is already set. Refusing to create/override automatically.')
  process.exit(2)
}

const mgmt = async (path: string, init: RequestInit = {}) => {
  const res = await fetch(`https://api.supabase.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  })
  const text = await res.text()
  let json: any = null
  try { json = text ? JSON.parse(text) : null } catch {}
  return { ok: res.ok, status: res.status, json, text }
}

function randSecret(bytes = 24) { return crypto.randomBytes(bytes).toString('base64url') + 'A1!' }

;(async () => {
  // 1) Create fresh project cctsrc-production
  const orgs = await mgmt('/v1/organizations')
  if (!orgs.ok) throw new Error(`Failed to list organizations (HTTP ${orgs.status})`)
  const orgId = (Array.isArray(orgs.json) ? orgs.json[0]?.id : null)
  if (!orgId) throw new Error('No organization found for token')
  const dbPass = randSecret(24)
  const region = process.env.PROD_REGION || 'eu-west-1'
  const create = await mgmt('/v1/projects', {
    method: 'POST',
    body: JSON.stringify({ name: 'cctsrc-production', organization_id: orgId, region, db_pass: dbPass, plan: 'free' }),
  })
  if (!create.ok) {
    throw new Error(`Project creation failed (HTTP ${create.status}): ${(create.json?.message || create.text || '').toString().slice(0,200)}`)
  }
  const ref = create.json?.ref || create.json?.id
  if (!ref) throw new Error('Created project ref missing from API response')
  if (stagingRef && ref === stagingRef) throw new Error('Refusing: new ref equals staging ref')

  // Save sensitive launch outputs to gitignored file only
  const launchEnvPath = '.env.production.launch'
  let out = fs.existsSync(launchEnvPath) ? fs.readFileSync(launchEnvPath,'utf8') : ''
  const up = (k: string, v: string) => {
    const re = new RegExp(`^${k}=.*$`, 'm')
    out = re.test(out) ? out.replace(re, `${k}=${v}`) : (out + `\n${k}=${v}`)
  }
  up('PROD_SUPABASE_REF', ref)
  up('PROD_DB_PASSWORD', dbPass)
  up('PROD_SUPABASE_URL', `https://${ref}.supabase.co`)
  fs.writeFileSync(launchEnvPath, out.replace(/^\n/, ''), 'utf8')

  console.log(`Created project ref: ${ref} (details written to gitignored ${launchEnvPath})`)
  console.log('Waiting for project to become healthy may take several minutes; poll status via Management API before applying schema.')

  // NOTE: Further steps (poll health, fetch API keys, apply schema, configure auth, create super admin,
  // load real content only, Vercel env changes, smoke tests) must be implemented/run once project is healthy.
  // They are intentionally staged to avoid partial/unsafe execution.
  appendHumanAction(`H-LAUNCH-1: New production project created (ref stored in .env.production.launch). Wait until ACTIVE_HEALTHY, then run the remaining bootstrap steps in scripts/bootstrap-production.ts / docs/LAUNCH_NEW_PROJECT.md.`)
  console.log('Bootstrap initialized. Complete remaining steps per docs/LAUNCH_NEW_PROJECT.md after project is ACTIVE_HEALTHY.')
})().catch((e) => {
  console.error(`FAILED: ${e?.message || e}`)
  process.exit(1)
})
