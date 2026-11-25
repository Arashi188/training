/**
 * Capture full-page previews of key screens in all three themes at 390px and 1440px.
 * Requires a staging-mode build served locally (scripts/preview-local-server.mjs).
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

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
loadEnv('.env.e2e')

const base = (process.env.PREVIEW_URL || 'http://127.0.0.1:4174').replace(/\/$/, '')
const themes = ['scholar', 'modern', 'warm']
const viewports = [{ name: '390', width: 390, height: 844 }, { name: '1440', width: 1440, height: 900 }]
const outRoot = path.resolve('docs/design/previews')
const errors = []
let browser

const hard = setTimeout(() => { console.error('HARD_TIMEOUT'); try { browser?.close() } catch {}; process.exit(124) }, 600000)

try {
  browser = await chromium.launch({ channel: 'msedge', headless: true, timeout: 20000 })
  for (const theme of themes) {
    fs.mkdirSync(path.join(outRoot, theme), { recursive: true })
    for (const vp of viewports) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 })
      const page = await ctx.newPage()
      const url = (route) => `${base}${route}${route.includes('?') ? '&' : '?'}theme=${theme}`
      const shot = async (name) => {
        await page.waitForTimeout(1200)
        await page.screenshot({ path: path.join(outRoot, theme, `${vp.name}-${name}.png`), fullPage: true })
        console.log(`${theme}/${vp.name}-${name}.png`)
      }

      await page.goto(url('/'), { waitUntil: 'domcontentloaded', timeout: 30000 })
      await shot('landing')

      await page.goto(url('/courses'), { waitUntil: 'domcontentloaded', timeout: 30000 })
      const syllabus = page.getByTestId('view-syllabus').first()
      await syllabus.waitFor({ timeout: 15000 }).catch(() => {})
      if (await syllabus.count()) { await syllabus.click(); await shot('catalog-syllabus') }
      else { await shot('catalog-syllabus'); errors.push(`${theme}/${vp.name}: no syllabus button`) }

      await page.goto(url('/learn/introduction-to-chaplaincy/ch-l1'), { waitUntil: 'domcontentloaded', timeout: 30000 })
      await shot('reader')

      await page.goto(url('/login'), { waitUntil: 'domcontentloaded', timeout: 30000 })
      await shot('login')

      // Admin requires a staff sign-in.
      const email = process.env.E2E_REGISTRAR_EMAIL
      const password = process.env.E2E_REGISTRAR_PASSWORD
      if (email && password) {
        await page.getByTestId('login-email').fill(email)
        await page.getByTestId('login-password').fill(password)
        await page.getByTestId('login-submit').click()
        await page.waitForURL(/\/admin/, { timeout: 30000 }).catch(() => {})
        await page.goto(url('/admin'), { waitUntil: 'domcontentloaded', timeout: 30000 })
        await shot('admin')
      } else errors.push(`${theme}/${vp.name}: no registrar credentials for admin shot`)
      await ctx.close()
    }
  }
  await browser.close()
  clearTimeout(hard)
  console.log(`CAPTURE_DONE errors=${errors.length}`)
  for (const e of errors) console.log(`- ${e}`)
  process.exit(errors.length ? 1 : 0)
} catch (err) {
  clearTimeout(hard)
  console.error(`CAPTURE_FAIL ${err && err.stack ? err.stack : String(err)}`)
  try { await browser?.close() } catch {}
  process.exit(1)
}
