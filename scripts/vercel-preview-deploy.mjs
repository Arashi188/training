#!/usr/bin/env node
/**
 * Redeploy the feature/course-cms preview via Vercel REST API using VERCEL_TOKEN,
 * wait for READY, then report the preview URL and Deployment Protection setting.
 * Never modifies production deployments or projects.
 *
 * Run: node scripts/vercel-preview-deploy.mjs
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
if (!token) { console.error('VERCEL_TOKEN missing'); process.exit(2) }
const project = process.env.VERCEL_PROJECT_ID || 'prj_Q4zPvgVbWXrQ1aYn8EjviyppH5RY'
const team = process.env.VERCEL_TEAM_ID || 'team_IBYwg74XdtQ3KASI4PMqrxX0'
const previousId = process.env.PREVIEW_REDEPLOY_ID || 'dpl_H6YJfDu8jdzs4zWnKkHqJVnaQgSF'
const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
const q = `teamId=${encodeURIComponent(team)}`

async function request(path, options = {}) {
  const res = await fetch(`https://api.vercel.com${path}`, { headers: H, ...options })
  const text = await res.text()
  let body; try { body = JSON.parse(text) } catch { body = text }
  if (!res.ok) {
    console.error(`API_FAIL ${options.method || 'GET'} ${path} status=${res.status}`)
    if (body && typeof body === 'object') console.error(JSON.stringify({ code: body.error?.code || body.code, message: body.error?.message || body.message }))
    else console.error(String(body).slice(0, 500))
    process.exit(1)
  }
  return body
}

console.log(`Redeploying preview from ${previousId} with latest commit`)
const created = await request(`/v13/deployments?forceNew=1&${q}`, {
  method: 'POST',
  body: JSON.stringify({
    deploymentId: previousId,
    withLatestCommit: true,
    name: 'training',
    project,
  }),
})
const id = created.id
console.log(`DEPLOYMENT_ID=${id} initial=${created.readyState}`)

let state = created.readyState
let deployment = created
const deadline = Date.now() + 240000
while (state !== 'READY' && state !== 'ERROR' && Date.now() < deadline) {
  await new Promise(r => setTimeout(r, 5000))
  deployment = await request(`/v13/deployments/${id}?${q}`)
  state = deployment.readyState
  console.log(`STATE=${state}`)
}
if (state !== 'READY') {
  console.error(`DEPLOY_NOT_READY state=${state} error=${deployment.errorMessage || ''}`)
  process.exit(1)
}

const url = deployment.url ? `https://${deployment.url}` : ''
const aliases = (deployment.alias || []).map(a => `https://${a}`)
console.log(`PREVIEW_URL=${url}`)
console.log(`ALIASES=${JSON.stringify(aliases)}`)
console.log(`READY_STATE=${state}`)

const projectInfo = await request(`/v9/projects/${project}?${q}`)
console.log(`DEPLOYMENT_PROTECTION=${JSON.stringify(projectInfo.deploymentProtection ?? null)}`)
console.log(`PROJECT_PUBLIC=${projectInfo.public}`)

fs.writeFileSync('docs/qa/logs/vercel-preview-deployment.json', JSON.stringify({
  deploymentId: id, url, aliases, readyState: state,
  deploymentProtection: projectInfo.deploymentProtection ?? null,
  checkedAt: new Date().toISOString(),
}, null, 2))
console.log('DEPLOY_OK')
