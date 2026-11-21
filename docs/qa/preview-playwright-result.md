# Preview Playwright sign-in result (2026-11-21)

Target: local preview proxy (`http://127.0.0.1:4174`) built from staging env (`VITE_BACKEND_MODE=supabase`, `VITE_DEMO_MODE=false`, `VITE_ENV_LABEL=staging`) with `vercel.json` headers applied. Vercel preview deployment was pending environment variables (see `docs/HUMAN_ACTIONS.md`).

Command: `npx playwright test e2e/preview-signin.spec.ts --project=desktop-1440 --no-deps --reporter=list` via `node scripts/run-with-timeout.mjs`.

## Result

| Test | Result |
|---|---|
| Linked student signs in, opens portal, views grades | **PASS** (8.3 s) |
| Registrar signs in and publishes a draft grade | **FAIL twice — stopped as instructed** |

## Exact error (both attempts)

```
Test timeout of 45000ms exceeded.

Error: expect(locator).toBeVisible() failed

Locator: getByTestId('admin-grades-table')
Expected: visible
Timeout: 45000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByTestId('admin-grades-table') with timeout 45000ms
  - waiting for getByTestId('admin-grades-table')
```

Failing line: `e2e/preview-signin.spec.ts:46` (`await expect(page.getByTestId('admin-grades-table')).toBeVisible({ timeout: 45_000 })`).

## Root cause from Playwright error context

The registrar signed in successfully and reached `/admin/grades`, but the grade book page showed **"No grades yet for this session — Add grade to start the grade book."** with `0 of 0 shown` for the default selected session (`2025/2026 First Semester`). Because there were no grade rows, the table (and therefore the `admin-grade-publish` buttons) was never rendered. This is a **test-data precondition**, not a sign-in, locator, or CSP failure.

## Not attempted further

Per instruction, after two failures the registrar journey was stopped. To resume: create at least one draft grade in the target session on staging, then rerun the registrar test; do not touch H6-flagged records.
