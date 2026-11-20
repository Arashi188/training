# QA Evidence Artifacts

This folder stores evidence produced by automated QA runs.

- `screenshots/` — dated Playwright screenshots (mobile 390px and desktop 1440px) per spec/step.
- `pdfs/` — printed/exported PDFs (receipts, fee statements, grade statements, transcripts) for owner review.
- `reports/` — Lighthouse and other generated reports.
- `playwright-report/` — Playwright HTML report (gitignored run output by config; regenerate via `npm run test:e2e:report` after a run).
- `test-results/` — traces/videos/failure artifacts (gitignored).

All e2e verification must target **STAGING** (`E2E_BASE_URL`), never production. Credentials/tokens are read from gitignored env files and must never be printed or committed.
