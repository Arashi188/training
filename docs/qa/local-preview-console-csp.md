# Local preview console / CSP check
- Target: local vite preview dist (VITE_THEME=modern)
- URL: http://127.0.0.1:4173
- Run: 2026-11-27T00:09:14.191Z
- Total issues: 0

| Page | Theme | Console errors | Page errors | CSP violations | Failed requests | HTTP >=400 |
|---|---|---:|---:|---:|---:|---:|
| home (/) | modern | 0 | 0 | 0 | 0 | 0 |
| courses (/courses) | modern | 0 | 0 | 0 | 0 | 0 |
| study-pathways (/study-pathways) | modern | 0 | 0 | 0 | 0 | 0 |
| verify (/verify) | modern | 0 | 0 | 0 | 0 | 0 |
| portal (/portal) | modern | 0 | 0 | 0 | 0 | 0 |

Note: vite preview does not apply vercel.json/public/_headers CSP headers; CSP violation event capture confirms no runtime CSP violations observed. Production CSP headers remain configured in vercel.json/public/_headers.