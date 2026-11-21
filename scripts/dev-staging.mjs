import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

function loadEnv(file) {
  const p = path.resolve(process.cwd(), file)
  if (!fs.existsSync(p)) return {}
  const out = {}
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    const k = t.slice(0, i).trim()
    let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    out[k] = v
  }
  return out
}

const envAgent = loadEnv('.env.agent')
const url = envAgent.STAGING_SUPABASE_URL || envAgent.VITE_SUPABASE_URL
const anon = envAgent.STAGING_SUPABASE_ANON_KEY || envAgent.VITE_SUPABASE_ANON_KEY
if (!url || !anon) {
  console.error('Missing STAGING_SUPABASE_URL/ANON (or VITE equivalents) in .env.agent')
  process.exit(2)
}

const port = process.env.PORT || '4173'
const host = process.env.HOST || '127.0.0.1'
const localUrl = `http://${host}:${port}/`
console.log(`Starting dev server against STAGING Supabase (${url}) with VITE_DEMO_MODE=false`)
console.log(`Local URL: ${localUrl}`)

const child = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev', '--', '--host', host, '--port', port], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: {
    ...process.env,
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_ANON_KEY: anon,
    VITE_DEMO_MODE: 'false',
  },
})
child.on('exit', (code) => process.exit(code ?? 0))
