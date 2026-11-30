import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const base = (process.env.PREVIEW_URL || 'http://127.0.0.1:4174').replace(/\/$/, '')
// No hardcoded certificate: staging QA credentials are intentionally cleaned.
// Set CERT_CODE explicitly when a real certificate needs preview captures.
const code = (process.env.CERT_CODE || '').trim()
const root = path.resolve('docs/design/previews')
const themes = ['scholar', 'modern', 'warm']
const viewports = [{ name: '390', width: 390, height: 844 }, { name: '1440', width: 1440, height: 900 }]
let browser
const hard = setTimeout(() => { console.error('HARD_TIMEOUT'); process.exit(124) }, 600000)
try {
  browser = await chromium.launch({ channel: 'msedge', headless: true, timeout: 20000 })
  for (const theme of themes) {
    fs.mkdirSync(path.join(root, theme), { recursive: true })
    for (const vp of viewports) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
      const page = await ctx.newPage()
      const u = (r) => `${base}${r}${r.includes('?') ? '&' : '?'}theme=${theme}`
      const shot = async (name, print = false) => {
        await page.waitForTimeout(1400)
        if (print) await page.emulateMedia({ media: 'print' })
        await page.screenshot({ path: path.join(root, theme, `${vp.name}-${name}.png`), fullPage: true })
        console.log(`${theme}/${vp.name}-${name}.png`)
        if (print) await page.emulateMedia({ media: 'screen' })
      }
      if (code) {
        await page.goto(u(`/certificates/${code}`), { waitUntil: 'domcontentloaded' })
        await shot('certificate')
        await shot('certificate-print', true)
        await page.goto(u(`/verify?code=${code}`), { waitUntil: 'domcontentloaded' })
        await shot('verify')
      } else console.log('CERT_CODE unset - skipping certificate/verify captures')
      await page.goto(u('/courses/introduction-to-chaplaincy/certificate'), { waitUntil: 'domcontentloaded' })
      await shot('certificate-requirements')
      await page.goto(u('/admin'), { waitUntil: 'domcontentloaded' })
      await shot('admin-overview')
      await ctx.close()
    }
  }
  await browser.close(); clearTimeout(hard)
  console.log('CAPTURE_8B_DONE')
} catch (e) { clearTimeout(hard); console.error(`CAPTURE_FAIL ${e?.stack || e}`); try { await browser?.close() } catch {}; process.exit(1) }
