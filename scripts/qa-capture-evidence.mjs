import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function loadEnv(file){const p=path.resolve(process.cwd(),file); if(!fs.existsSync(p)) return; for(const line of fs.readFileSync(p,'utf8').split(/\r?\n/)){const t=line.trim(); if(!t||t.startsWith('#')) continue; const i=t.indexOf('='); if(i===-1) continue; const k=t.slice(0,i).trim(); let v=t.slice(i+1).trim(); if((v.startsWith('"')&&v.endsWith('"'))||(v.startsWith("'")&&v.endsWith("'"))) v=v.slice(1,-1); if(!(k in process.env)) process.env[k]=v;}}
loadEnv('.env.e2e'); loadEnv('.env.agent');

const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:4173';
const email = process.env.E2E_STUDENT_LINKED_EMAIL;
const password = process.env.E2E_STUDENT_LINKED_PASSWORD;
const outDir = 'docs/qa/screenshots';
const pdfDir = 'docs/qa/pdfs';
fs.mkdirSync(outDir,{recursive:true}); fs.mkdirSync(pdfDir,{recursive:true});
const axeResults = [];

async function snap(page, name, viewport) {
  await page.setViewportSize(viewport);
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, `${name}-${viewport.width}x${viewport.height}.png`), fullPage: true });
}
async function axe(page, name) {
  try {
    const r = await new AxeBuilder({ page }).analyze();
    axeResults.push({ name, violations: r.violations.length, violationIds: r.violations.map(v=>v.id) });
  } catch(e) { axeResults.push({ name, error: String(e).slice(0,120) }); }
}
async function pdf(page, name) {
  try { await page.pdf({ path: path.join(pdfDir, `${name}.pdf`), format:'A4', printBackground:true }); return true; } catch(e){ return false; }
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const report = { baseURL, shots: [], pdfs: [], errors: [] };

try {
  await page.goto(baseURL+'/', { waitUntil:'domcontentloaded', timeout:30000 });
  await page.waitForTimeout(2000);
  await snap(page,'homepage',{width:1440,height:900}); await snap(page,'homepage',{width:390,height:844});
  await axe(page,'homepage'); report.shots.push('homepage');

  await page.goto(baseURL+'/login', { waitUntil:'domcontentloaded', timeout:30000 });
  await page.getByLabel(/email/i).fill(email);
  const pw = page.getByLabel(/^password$/i);
  if (await pw.count()===1) await pw.fill(password); else await page.locator('input[type="password"]').first().fill(password);
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  await page.waitForTimeout(5000);
  await snap(page,'after-login',{width:1440,height:900}); await snap(page,'after-login',{width:390,height:844});
  report.shots.push('after-login');

  for (const route of ['/portal','/dashboard','/app']) {
    await page.goto(baseURL+route, { waitUntil:'domcontentloaded', timeout:15000 }).catch(()=>{});
    await page.waitForTimeout(2000);
    if (!page.url().includes('/login')) {
      await snap(page,'portal',{width:1440,height:900}); await snap(page,'portal',{width:390,height:844});
      await axe(page,'portal'); report.shots.push(`portal:${route}`);
      if (await pdf(page,'portal-page')) report.pdfs.push('portal-page.pdf');
      break;
    }
  }

  // try lesson page
  await page.goto(baseURL+'/courses', { waitUntil:'domcontentloaded', timeout:15000 }).catch(()=>{});
  await page.waitForTimeout(2000);
  await snap(page,'courses',{width:1440,height:900}); await snap(page,'courses',{width:390,height:844});
  await axe(page,'courses'); report.shots.push('courses');

  // try first course detail/lesson link
  const courseLink = page.locator('a[href*="/courses/"]').first();
  if (await courseLink.count()) {
    await courseLink.click().catch(()=>{});
    await page.waitForTimeout(2500);
    await snap(page,'course-detail',{width:1440,height:900}); await snap(page,'course-detail',{width:390,height:844});
    await axe(page,'course-detail'); report.shots.push('course-detail');
    if (await pdf(page,'course-detail')) report.pdfs.push('course-detail.pdf');
  }
} catch(e) { report.errors.push(String(e).slice(0,300)); }

await browser.close();
fs.writeFileSync('docs/qa/logs/capture-evidence.json', JSON.stringify({ ...report, axe: axeResults }, null, 2));
console.log(JSON.stringify({ shots: report.shots, pdfs: report.pdfs, axe: axeResults, errors: report.errors }));
