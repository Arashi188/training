import fs from 'node:fs/promises'
import path from 'node:path'
import type { Page, TestInfo } from '@playwright/test'
import { datedName } from './env'

export async function ensureEvidenceDirs() {
  await fs.mkdir(path.resolve('docs/qa/screenshots'), { recursive: true })
  await fs.mkdir(path.resolve('docs/qa/pdfs'), { recursive: true })
  await fs.mkdir(path.resolve('docs/qa/reports'), { recursive: true })
}

export function evidenceSlug(testInfo: TestInfo, label: string) {
  const project = testInfo.project.name
  const title = testInfo.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase()
  return datedName(`${project}-${title}-${label}`)
}

export async function saveScreenshot(page: Page, testInfo: TestInfo, label: string) {
  await ensureEvidenceDirs()
  const file = path.resolve('docs/qa/screenshots', `${evidenceSlug(testInfo, label)}.png`)
  await page.screenshot({ path: file, fullPage: true })
  await testInfo.attach(`screenshot-${label}`, { path: file, contentType: 'image/png' })
  return file
}

export async function savePagePdf(page: Page, testInfo: TestInfo, label: string) {
  await ensureEvidenceDirs()
  const file = path.resolve('docs/qa/pdfs', `${evidenceSlug(testInfo, label)}.pdf`)
  await page.pdf({ path: file, format: 'A4', printBackground: true })
  await testInfo.attach(`pdf-${label}`, { path: file, contentType: 'application/pdf' })
  return file
}
