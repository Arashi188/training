import fs from 'node:fs';
import path from 'node:path';

const base = 'https://chosencollege.com.ng';
const staticRoutes = [
  '/', '/about', '/about/accreditation', '/about/leadership', '/about/governance',
  '/official-notice', '/handbook', '/academics', '/fees',
  '/programmes', '/programmes/certificate-diploma', '/programmes/bachelor', '/programmes/graduate', '/programmes/professional',
  '/departments', '/admissions', '/admissions/apply', '/admissions/requirements', '/admissions/status',
  '/research', '/publications', '/chaplain-corps', '/partners', '/news', '/contact', '/faq', '/terms', '/privacy', '/courses'
];

// Extract programme slugs from curriculum data
let programmeSlugs = [];
try {
  const cur = fs.readFileSync(path.resolve('src/data/curriculum.ts'), 'utf8');
  const matches = [...cur.matchAll(/slug:\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  programmeSlugs = [...new Set(matches)].filter(Boolean);
} catch {}
for (const s of programmeSlugs) staticRoutes.push(`/programmes/${s}`);

// Department slugs from SitePages
try {
  const sp = fs.readFileSync(path.resolve('src/pages/SitePages.tsx'), 'utf8');
  const matches = [...sp.matchAll(/\['([a-z0-9-]+)','/g)].map(m => m[1]).filter(s => s.includes('-'));
  for (const s of matches) if (!staticRoutes.includes(`/departments/${s}`)) staticRoutes.push(`/departments/${s}`);
} catch {}

const unique = [...new Set(staticRoutes)];
const now = new Date().toISOString().slice(0,10);
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${unique.map(r => `  <url><loc>${base}${r}</loc><lastmod>${now}</lastmod></url>`).join('\n')}\n</urlset>\n`;
fs.mkdirSync(path.resolve('public'), { recursive: true });
fs.writeFileSync(path.resolve('public/sitemap.xml'), xml);
console.log(`Wrote public/sitemap.xml with ${unique.length} URLs`);
