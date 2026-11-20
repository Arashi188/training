# Decisions (autonomous defaults)

> Items marked **defaulted, owner may override** were decided automatically per run rules to avoid blocking.

- **2026-11-16 (defaulted, owner may override):** Demo accounts and known passwords will exist only on staging. Production will keep `VITE_DEMO_MODE=false` and have no demo users.
- **2026-11-16 (defaulted, owner may override):** Prospectus contradictions (CGPA, refunds, TOEFL, and others found) will be implemented using the more student-protective reading as configurable rules, cited with section numbers/quotes in `docs/PROSPECTUS_ISSUES.md`, and listed for client ruling.
- **2026-11-16 (defaulted, owner may override):** Visual/print-quality checks that automation cannot judge will be recorded in `docs/HUMAN_ACTIONS.md` as "owner to confirm" with exact steps and not ticked in the checklist.
- **2026-11-17 (owner update):** Current Supabase project `qhadntzjzzgnfwktcbpq` is designated as **staging/test** (QA/demo data only, no real users). `STAGING_SUPABASE_REF` set accordingly; `PROD_SUPABASE_REF` left empty until a real production project exists. No new project created.
- **2026-11-17 (safety):** Pre-destructive safety check flagged 7 suspect records (masked) in staging; per rules, all destructive resets/deletes are **paused** and non-destructive work continues until owner confirms all data is test-only. See `docs/HUMAN_ACTIONS.md` and `docs/qa/safety-check.json`.
