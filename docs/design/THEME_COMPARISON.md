# Theme comparison — CCTSRC (Phase 8A)

All screenshots were captured from a **staging-mode local preview** of the same build; only `?theme=` changed between shots. Screens: landing, catalog with syllabus drawer open, reader, admin dashboard, login — at **390px** and **1440px**, full page.

| Theme | Files | Description |
|---|---|---|
| **scholar** (default) | `previews/scholar/390-*.png`, `previews/scholar/1440-*.png` | Ivory canvas with deep-navy surfaces and a gold accent. Serif (Fraunces) headings give a scholarly, institutional feel; generous spacing and restrained borders. Best fit for the existing CCTSRC identity. |
| **modern** | `previews/modern/390-*.png`, `previews/modern/1440-*.png` | White and slate with a vivid indigo accent. Sans-serif headings, rounded cards and a slightly tighter information density give a contemporary learning-platform look. |
| **warm** | `previews/warm/390-*.png`, `previews/warm/1440-*.png` | Cream background, terracotta accent and deep-green text, with friendlier rounded corners and sans-serif headings. Softer, community-oriented tone. |

## Verified behaviour
- `data-theme` on `<html>` changes every themed colour, radius, shadow, font and spacing through CSS variables in `src/styles/themes.css`; no component-level code changes are needed to switch.
- Reading text in the lesson reader stays **Inter** in all three themes (`--reading-font`).
- Headings use Fraunces in **scholar**, Inter in **modern** and **warm**.
- Staging banner and `noindex` are present in every captured page (the capture ran with `VITE_ENV_LABEL=staging`).
- Contrast: deep text on light surfaces; accent buttons use `--accent-contrast` (dark navy on gold in scholar, white on indigo/terracotta in the others).

Captured files (per theme): `390-landing.png`, `390-catalog-syllabus.png`, `390-reader.png`, `390-login.png`, `390-admin.png` and the same five with the `1440-` prefix.

Re-capture: `node scripts/run-with-timeout.mjs --timeout-ms 660000 --log docs/qa/logs/theme-previews.log -- node scripts/capture-theme-previews.mjs` (with `scripts/preview-local-server.mjs 4174` running against a staging-mode build).
