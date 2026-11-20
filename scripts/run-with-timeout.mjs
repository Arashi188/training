import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

/**
 * Run a command with hard timeout, stream output to log file + console, kill process tree on timeout.
 * Usage: node scripts/run-with-timeout.mjs --timeout-ms 120000 --log docs/qa/logs/foo.log -- <cmd> [args...]
 */
function arg(name, def = null) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : def
}
const timeoutMs = Number(arg('--timeout-ms', '120000'))
const logPath = arg('--log')
const sep = process.argv.indexOf('--')
if (sep < 0 || !process.argv[sep + 1]) {
  console.error('Usage: node scripts/run-with-timeout.mjs --timeout-ms <ms> --log <file> -- <cmd> [args...]')
  process.exit(2)
}
const cmd = process.argv[sep + 1]
const args = process.argv.slice(sep + 2)

if (logPath) {
  fs.mkdirSync(path.dirname(logPath), { recursive: true })
}
const out = logPath ? fs.createWriteStream(logPath, { flags: 'a' }) : null
const write = (chunk) => {
  if (out) out.write(chunk)
  process.stdout.write(chunk)
}
const writeErr = (chunk) => {
  if (out) out.write(chunk)
  process.stderr.write(chunk)
}

const child = spawn(cmd, args, {
  stdio: ['ignore', 'pipe', 'pipe'],
  shell: process.platform === 'win32',
  env: process.env,
})
if (out) {
  out.write(`\n=== START ${new Date().toISOString()} cmd=${cmd} args=${JSON.stringify(args)} timeoutMs=${timeoutMs} pid=${child.pid} ===\n`)
}
child.stdout?.on('data', write)
child.stderr?.on('data', writeErr)

let done = false
const finish = (code, signal, reason) => {
  if (done) return
  done = true
  if (out) out.write(`\n=== END ${new Date().toISOString()} code=${code} signal=${signal || ''} reason=${reason || ''} ===\n`)
  if (out) out.end(() => process.exit(code ?? 1))
  else process.exit(code ?? 1)
}

const killer = setTimeout(() => {
  writeErr(`\n[TIMEOUT] Exceeded ${timeoutMs}ms, killing process tree pid=${child.pid}\n`)
  if (process.platform === 'win32' && child.pid) {
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', shell: true })
  } else {
    try { child.kill('SIGKILL') } catch {}
  }
  setTimeout(() => finish(124, 'SIGKILL', 'timeout'), 3000)
}, timeoutMs)

child.on('error', (err) => {
  clearTimeout(killer)
  writeErr(`\n[SPAWN_ERROR] ${err.message}\n`)
  finish(127, null, 'spawn_error')
})
child.on('close', (code, signal) => {
  clearTimeout(killer)
  finish(code ?? 1, signal, 'close')
})
