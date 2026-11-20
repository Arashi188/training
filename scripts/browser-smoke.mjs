import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const appUrl = process.env.SMOKE_URL || 'http://127.0.0.1:4173/'
const logDir = path.resolve('docs/qa/logs')
fs.mkdirSync(logDir, { recursive: true })
const logFile = path.join(logDir, `browser-smoke-${new Date().toISOString().replace(/[:.]/g,'-')}.log`)
const lines = []
const log = (msg) => { const line = `[${new Date().toISOString()}] ${msg}`; console.log(line); lines.push(line) }

let browser
let context
let page
const hardTimeout = setTimeout(() => {
  log('HARD_TIMEOUT: browser smoke exceeded 20000ms')
  try { fs.writeFileSync(logFile, lines.join('\n') + '\n') } catch {}
  process.exit(124)
}, 20000)

try {
  log(`Launching msedge headless for ${appUrl}`)
  browser = await chromium.launch({ channel: 'msedge', headless: true, timeout: 15000 })
  context = await browser.newContext()
  page = await context.newPage()
  log('Opening about:blank')
  await page.goto('about:blank', { timeout: 10000, waitUntil: 'domcontentloaded' })
  log(`about:blank title="${await page.title()}"`)
  log(`Opening app ${appUrl}`)
  await page.goto(appUrl, { timeout: 15000, waitUntil: 'domcontentloaded' })
  const title = await page.title()
  log(`APP_TITLE=${title}`)
  log(`APP_URL=${page.url()}`)
  log('SMOKE_PASS')
  try { fs.writeFileSync(logFile, lines.join('\n') + '\n') } catch {}
  clearTimeout(hardTimeout)
  await browser.close()
  process.exit(0)
} catch (err) {
  log(`SMOKE_FAIL: ${err && err.stack ? err.stack : String(err)}`)
  try { fs.writeFileSync(logFile, lines.join('\n') + '\n') } catch {}
  clearTimeout(hardTimeout)
  try { await browser?.close() } catch {}
  process.exit(1)
}
