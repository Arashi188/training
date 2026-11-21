/**
 * Local stand-in for a Vercel PREVIEW deployment: serves dist/ with SPA fallback
 * and applies the security headers from vercel.json plus X-Robots-Tag: noindex
 * (matching middleware.ts for non-production deployments). Used for the console
 * check and Playwright sign-in test until Vercel preview env vars are configured.
 *
 * Run: node scripts/preview-local-server.mjs [port]
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const port = Number(process.argv[2] || 4174)
const dist = path.resolve('dist')
const cfg = JSON.parse(fs.readFileSync('vercel.json', 'utf8'))

function headersFor(urlPath) {
  const out = {}
  for (const rule of cfg.headers || []) {
    const src = rule.source || ''
    let match = false
    if (src === '/(.*)') match = true
    else if (src === urlPath) match = true
    else if (src.endsWith('/(.*)') && urlPath.startsWith(src.slice(0, -4))) match = true
    if (match) for (const h of rule.headers || []) out[h.key] = h.value
  }
  out['X-Robots-Tag'] = 'noindex, nofollow'
  return out
}

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.xml': 'application/xml', '.txt': 'text/plain',
}

http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${port}`)
  let file = path.join(dist, decodeURIComponent(url.pathname))
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html')
  const ext = path.extname(file)
  res.writeHead(200, {
    'Content-Type': mime[ext] || 'application/octet-stream',
    ...headersFor(url.pathname),
  })
  fs.createReadStream(file).pipe(res)
}).listen(port, '127.0.0.1', () => console.log(`preview-local-server listening on http://127.0.0.1:${port}`))
