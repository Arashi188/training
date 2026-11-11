# Homepage design & photo slots

The homepage (`/`) is design-only and works with **zero photos** (art-directed fallbacks). Dropping a correctly named file in `src/assets/photos/` replaces the corresponding fallback automatically — **no code changes required**.

Supported formats: `.webp`, `.jpg`, `.jpeg`, `.png`, `.avif` (use the exact filename below).

## Photo slots

| Slot | Filename | Recommended size | Aspect | What to shoot / use |
|---|---|---:|---:|---|
| Hero portrait | `hero.webp` | 1200 × 1500 | 4:5 (tall, arched top in UI) | Warm, dignified portrait or campus/ministry moment; faith-neutral, welcoming. Good subject separation; space at top/bottom for overlay cards. |
| About landscape | `about.webp` | 1600 × 1000 | ~16:10 | Campus, classroom, study, or community learning scene; natural light, respectful and inclusive. |
| Leader portrait | `leader.webp` | 800 × 1000 | 4:5 | Portrait of Rev. S.O. Adelugba (Founder & President — confirm title with client). Neutral/warm background, clear face, professional. |
| Chaplaincy banner | `chaplaincy.webp` | 2000 × 900 | ~20:9 (wide) | Chaplaincy/service in context (care, support, community) — faith-neutral and sensitive (no identifiable patients/private situations without consent). |
| News cover 1 | `news-1.webp` | 1200 × 675 | 16:9 | Admissions/campus/community visual for first featured news item. |
| News cover 2 | `news-2.webp` | 1200 × 675 | 16:9 | Academic/exams/study visual for second featured news item. |
| News cover 3 | `news-3.webp` | 1200 × 675 | 16:9 | Short courses/learning visual for third featured news item. |
| Logo (mark/lockup asset) | `logo.svg` or `logo.png` | SVG preferred; PNG ≥ 512px wide | — | Official crest/wordmark for future use in the header/brand assets (current UI uses a typographic lockup). |

## Notes
- **Faith-neutral:** the institution serves Christian, Islamic, and African Traditional Religion learners equally. Avoid imagery that privileges one tradition; prefer open books, learning, service, light/architecture motifs, and inclusive community scenes.
- **Fallbacks:** when a file is missing, `PhotoSlot` renders an intentional navy-to-deep-blue duotone with a gold line motif and subtle grain (no stripes, no "image here" text, no initials).
- **Performance:** images are lazy-loaded with dimensions/aspect set; supply reasonably optimized files (WebP recommended).
- **Alt text:** provided in code/config for accessibility; update if the subject matter of a photo changes meaningfully.
- **Do not invent facts:** captions/statuses on the homepage are derived from `src/config/brand.ts` and data; keep imagery consistent with verified information.

## How to add
1. Export/prepare the image at the recommended size.
2. Name it exactly as above (e.g. `hero.webp`).
3. Drop it into `src/assets/photos/`.
4. Rebuild/redeploy — the homepage will use it automatically.
