#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process'

const port = process.env.PORT || '5173'
const url = `http://localhost:${port}`

function has(cmd) {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore', shell: process.platform === 'win32' })
  return r.status === 0
}

const tool = has('cloudflared') ? 'cloudflared' : has('ngrok') ? 'ngrok' : null
if (!tool) {
  console.error('No tunnel tool found. Install cloudflared (recommended) or ngrok, then rerun: npm run dev:staging:tunnel')
  process.exit(2)
}

console.warn('WARNING: This creates a temporary public HTTPS tunnel to your local dev server.')
console.warn('WARNING: Staging/local content exposed through this tunnel may be publicly reachable while it runs.')
console.warn('WARNING: Do not use with production secrets or sensitive real data. Stop with Ctrl+C.')

const args = tool === 'cloudflared'
  ? ['tunnel', '--url', url]
  : ['http', port]

const child = spawn(tool, args, { stdio: 'inherit', shell: process.platform === 'win32' })

const shutdown = () => {
  try { child.kill('SIGINT') } catch {}
  setTimeout(() => { try { child.kill('SIGTERM') } catch {} }, 1500)
}
process.on('SIGINT', () => { shutdown(); process.exit(0) })
process.on('SIGTERM', () => { shutdown(); process.exit(0) })
child.on('exit', (code) => process.exit(code ?? 0))
