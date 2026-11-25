# How to change the theme

## For an owner (no code changes)
The production theme is chosen at **build time** by the `VITE_THEME` environment variable:

| Value | Look |
|---|---|
| `scholar` | Ivory + deep navy + gold, serif headings (default) |
| `modern` | White + slate + indigo, rounded sans-serif cards |
| `warm` | Cream + terracotta + deep green, friendly rounded sans |

On a **staging/demo deployment only**, append `?theme=scholar`, `?theme=modern` or `?theme=warm` to any URL to preview a theme without rebuilding. The override is ignored in production (`VITE_ENV_LABEL` must be `staging` or `VITE_DEMO_MODE=true`).

## For a developer
- Tokens live in `src/styles/themes.css` under `[data-theme='…']`. Change colours, radii, shadows, fonts or spacing there only.
- `src/lib/theme.ts` reads `VITE_THEME`, applies the staging-only `?theme=` override and sets `document.documentElement.dataset.theme` before React renders (`src/main.tsx`).
- Components use token-derived Tailwind values such as `bg-[var(--surface)]`, `text-[var(--ink)]`, `border-[var(--border)]`, `bg-[var(--accent)]` and the `.font-display` class. Do not introduce new hard-coded hex colours in components.
- Lesson reading text must keep `var(--reading-font)` (Inter in every theme).

## Add a new theme
1. Add a `[data-theme='name']` block in `src/styles/themes.css` defining all tokens.
2. Add the name to `THEMES` in `src/lib/theme.ts`.
3. Add a row in `docs/design/THEME_COMPARISON.md` and recapture previews with `scripts/capture-theme-previews.mjs`.

## Local preview commands
```bash
# Build a staging-mode bundle (theme override enabled)
node scripts/run-with-timeout.mjs --timeout-ms 600000 --log docs/qa/logs/build-preview-local.log -- node <staging-build-script>

# Serve it
node scripts/run-with-timeout.mjs --timeout-ms 900000 --log docs/qa/logs/preview-local-server.log -- node scripts/preview-local-server.mjs 4174

# Open a theme
# http://127.0.0.1:4174/?theme=scholar
# http://127.0.0.1:4174/?theme=modern
# http://127.0.0.1:4174/?theme=warm
```
