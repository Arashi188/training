# BereanPath Academy — Visual & UI Reference Spec

Place your 4 captured screenshots (`01-landing-catalog.png`, `02-course-reader.png`, `03-admin-studio.png`, `04-certificate-preview.png`) in `docs/design/reference/` alongside this file.

## 1. Visual Identity & Color System
- **Theme Mode:** Deep dark-slate studio theme (`bg-slate-950` canvas, `bg-slate-900` elevated cards/panels, `border-slate-800` subtle dividers) contrasted with crisp white/ivory print styling (`bg-white`, `border-amber-600/30`) on the Certificate view.
- **Primary Brand Accent:** Warm Amber / Gold (`amber-400` / `amber-500`) for active tabs, CTAs, progress bars, badges, and scriptural highlights.
- **Semantic Status Colors:**
  - **Completed / Valid / Revenue:** Emerald (`emerald-400` text, `emerald-500/20` badge fill)
  - **Draft / Warning:** Amber (`amber-300` text, `amber-500/20` badge fill)
  - **Locked / Deficit / Refunded:** Rose (`rose-400` text, `rose-500/20` badge fill)

## 2. Typography Hierarchy
- **Headings & Academic Titles:** Serif display (`font-serif font-extrabold`) for course titles, hero headlines, lesson headings, and certificate typography.
- **UI Controls, Metadata & Tables:** Clean geometric sans-serif (`font-sans`) with uppercase tracked micro-labels (`text-[10px] uppercase tracking-widest font-bold`).
- **Verification Codes & Transaction IDs:** Monospace (`font-mono`) for credential IDs (`BPA-2026-XXXXXX`) and ledger IDs (`TXN-XXXX`).

## 3. Page-by-Page Layout Blueprints

### `01-landing-catalog.png` — Public Landing & Course Catalog
- **Sticky Top Bar:** Brand logo badge (`BookOpen` in amber gradient square) + `BereanPath` wordmark on the left; pill-shaped view switcher in the center.
- **Hero Section:** Centered badge pill, two-line serif headline with amber gradient highlight, concise value proposition, and rounded search bar.
- **Catalog Grid:** Horizontal category filter pills above a 3-column responsive card grid (`rounded-2xl`, `bg-slate-900`, `border-slate-800`). Each card has a 16:9 cover image with category tag overlay, title, 3-line summary, and split footer actions (`View Syllabus` + amber `Start Course`).

### `02-course-reader.png` — Course Reader View
- **Split Layout:** Left collapsible syllabus sidebar (`w-80`, `bg-slate-900`) showing overall completion percentage and chapter checklist; right centered reading column (`max-w-3xl`).
- **Content Blocks:**
  - Header with category tag, completion toggle pill, and serif lesson title.
  - Readable prose paragraphs (`font-serif text-base leading-relaxed`).
  - **Diagram Card:** `bg-slate-900` rounded container with 3-column sub-cards (`bg-slate-950`) illustrating theological/hermeneutical pillars.
  - **Takeaway Callout:** `bg-amber-500/10` with a thick `border-l-4 border-amber-500` left accent.
  - **Reflection Notes & Inline Quiz:** Stacked cards below the article with instant answer highlighting and explanation box.

### `03-admin-studio.png` — Admin Studio & Dashboard
- **Top KPI Strip:** 4-column summary cards (`Total Courses`, `Registered Students`, `Certificates Issued`, `Gross Revenue`) with large serif numbers.
- **Sub-Navigation & Action Row:** Pill tabs (`Course Manager`, `Learner Directory`, `Finances Ledger`) paired with an amber `+ Create Course` CTA button.
- **Tables & Cards:** Clean `divide-y divide-slate-800` data tables for learners and financial transactions, plus modal forms for creating new courses.

### `04-certificate-preview.png` — Certificate Preview
- **Print-Ready Card:** High-contrast white card (`bg-white text-slate-900 rounded-3xl border-8 border-amber-600/30`) centered on the dark canvas.
- **Hierarchy:** Academy header -> uppercase `CERTIFICATE OF COMPLETION` -> italicized serif student name with bottom rule -> highlighted amber course box (`bg-amber-50 border-amber-200`) -> footer with monospace Credential ID, issue date, and `Print Certificate` button (`window.print()`).