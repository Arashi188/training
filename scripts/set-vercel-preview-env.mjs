#!/usr/bin/env node
/**
 * Set PREVIEW-only Vercel environment variables for this project using VERCEL_TOKEN.
 * Values are read from .env.agent and sent directly to the Vercel API; never printed.
 * Production / Development variables are never modified.
 *
 * Run: node scripts/set-vercel-preview-env.mjs
 */
import fs from 'node:fs'

function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const t = line.trim(); if (!t || t.startsWith('#')) continue
    const i = t.indexOf('='); if (i === -1) continue
    const k = t.slice(0, i).trim(); let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (!(k in process.env)) process.env[k] = v
  }
}
loadEnv('.env.agent')

const token = process.env.VERCEL_TOKEN
if (!token) { console.error('VERCEL_TOKEN missing in .env.agent'); process.exit(2) }
const project = process.env.VERCEL_PROJECT_ID || 'prj_Q4zPvgVbWXrQ1aYn8EjviyppH5RY'
const team = process.env.VERCEL_TEAM_ID || 'team_IBYwg74XdtQ3KASI4PMqrxX0'
if (process.env.VERCEL_PROJECT_REF && process.env.VERCEL_PROJECT_REF !== project) {
  console.error('Refusing: VERCEL_PROJECT_REF mismatch'); process.exit(3)
}

const wanted = [
  ['VITE_SUPABASE_URL', process.env.STAGING_SUPABASE_URL],
  ['VITE_SUPABASE_ANON_KEY', process.env.STAGING_SUPABASE_ANON_KEY],
  ['VITE_BACKEND_MODE', 'supabase'],
  ['VITE_DEMO_MODE', 'false'],
  ['VITE_ENV_LABEL', 'staging'],
  ['VITE_THEME', 'modern'],
]
for (const [key, value] of wanted) {
  if (!value) { console.error(`Missing staging value for ${key}`); process.exit(2) }
}

const base = `https://api.vercel.com/v10/projects/${project}/env?teamId=${encodeURIComponent(team)}`

// Read existing preview entries; do not touch other targets.
const listRes = await fetch(`https://api.vercel.com/v9/projects/${project}/env?teamId=${encodeURIComponent(team)}`, {
  headers: { Authorization: `Bearer ${token}` },
})
if (!listRes.ok) { console.error(`GET env failed status=${listRes.status}`); process.exit(1) }
const existing = await listRes.json()
const rows = Array.isArray(existing) ? existing : (existing.envs || [])
const previewByKey = new Map()
for (const r of rows) {
  const targets = Array.isArray(r.target) ? r.target : []
  if (targets.includes('preview')) previewByKey.set(r.key, r)
}

const toCreate = wanted.filter(([key]) => !previewByKey.has(key)).map(([key, value]) => ({
  key, value, type: 'plain', target: ['preview'],
  comment: 'CCTSRC staging preview (feature/course-cms)',
}))
const toUpdate = wanted.filter(([key]) => previewByKey.has(key)).map(([key, value]) => ({
  id: previewByKey.get(key).id, key, value, type: 'plain', target: ['preview'],
}))

if (toCreate.length) {
  const res = await fetch(base, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(toCreate),
  })
  const text = await res.text()
  if (!res.ok) { console.error(`POST env failed status=${res.status}: ${text.slice(0, 800)}`); process.exit(1) }
  const body = JSON.parse(text)
  console.log(`CREATED=${toCreate.length} keys=[${toCreate.map(x => x.key).join(', ')}]`)
  if (body.failed?.length) {
    console.error(`FAILED=${body.failed.length}`)
    for (const f of body.failed) console.error(`- ${f.error?.code || 'error'}: ${f.error?.message || ''}`)
    process.exit(1)
  }
} else console.log('CREATED=0 (all preview vars already present)')

if (toUpdate.length) {
  let updated = 0
  for (const item of toUpdate) {
    const patchRes = await fetch(`https://api.vercel.com/v9/projects/${project}/env/${item.id}?teamId=${encodeURIComponent(team)}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: item.key, value: item.value, target: ['preview'] }),
    })
    if (!patchRes.ok) { console.error(`PATCH preview env failed for ${item.key} status=${patchRes.status}`); process.exit(1) }
    updated++
  }
  console.log(`UPDATED=${updated} keys=[${toUpdate.map(x => x.key).join(', ')}]`)
}

// Verify: print key/target only (never values).
const verify = await fetch(`https://api.vercel.com/v9/projects/${project}/env?teamId=${encodeURIComponent(team)}`, {
  headers: { Authorization: `Bearer ${token}` },
})
const vbody = await verify.json()
const vrows = Array.isArray(vbody) ? vbody : (vbody.envs || [])
for (const [key] of wanted) {
  const matches = vrows.filter(r => r.key === key)
  console.log(`VERIFY ${key}: ${matches.map(r => JSON.stringify(r.target)).join(' ') || 'MISSING'}`)
}
console.log('PREVIEW_ENV_OK')
