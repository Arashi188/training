# BereanPath Academy — Full Build Prompt

Build **BereanPath Academy**, a text-and-image Christian e-learning platform (strictly text, diagrams, and images—no video lessons) modeled on structured online learning platforms. Build it with **four distinct views/pages** connected through a shared application state/store so changes in one view immediately reflect across the rest of the app.

---

## Core Product Requirements

1. **Text & Visual Learning Only:** Every lesson uses structured prose, visual diagram/image cards (custom SVGs or clean visual blocks), and key takeaway callouts—no video players.
2. **Christian Study Focus:** All courses, sample content, categories, and ministry branding belong to **BereanPath Academy**, focused on biblical studies, Christian theology, church history, and spiritual formation.
3. **Separate Views + Shared State:** Keep each of the four views modular in its own component/page file, wired together via a shared React Context or state store (with optional `localStorage` persistence).

---

## 1. Public Landing Page & Course Catalog (`/`)

- **Header & Navigation:** Brand logo and name (**BereanPath Academy**), live search bar, category quick-filters, and navigation triggers to jump between the Catalog, Course Reader, Admin Dashboard, and Certificate Preview.
- **Hero Section:** Clear value proposition for self-paced text-and-image Christian study, primary CTAs to browse or start a course, highlights emphasizing zero video fluff and completion certificates, and a quick summary card.
- **Statement of Faith / Trust Section or Modal:** Accessible modal or section explaining the ministry's doctrinal foundation and learning approach.
- **Interactive Course Catalog:**
  - Filter courses by keyword search, category, difficulty/audience level, or duration.
  - Course cards displaying title, summary, category badge, reading time, module/chapter count, and actions for **View Syllabus** and **Start Course**.
  - **Syllabus Modal / Drawer:** Shows course learning objectives, prerequisites, estimated reading time, and a full list of modules and chapters.

---

## 2. Course Reader View (`/learn/:courseId`)

- **Top Reader Bar:** Shows active course title, overall completion percentage bar, font size adjuster (`Small`, `Medium`, `Large`), and quick navigation back to the catalog or onward to the certificate.
- **Collapsible Module & Chapter Sidebar:** Lists modules and chapters with active highlighting, completion checkmarks, and estimated reading time per chapter.
- **Distraction-Free Reading Canvas:**
  - Clean typography scaled by the user's chosen font size.
  - Structured content blocks: readable paragraphs, visual diagram/image cards with captions, and highlighted **Key Takeaway** callout boxes.
  - **Personal Reflection Notes:** Per-chapter notes input saved to shared state so learners can record study takeaways.
- **End-of-Chapter Knowledge Check:**
  - Multiple-choice questions per chapter with immediate answer validation, explanations for why answers are right or wrong, and dynamic score tracking.
- **Lesson Controls & Completion:** Previous/Next chapter buttons, a **Mark Chapter Complete** toggle, and an unlock action to view the certificate once requirements are met.

---

## 3. Admin Dashboard & Course Builder (`/admin`)

- **KPI Analytics Overview:** Metric cards for Total Students, Active Learners, Course Completions, Revenue/Donations, and Issued Certificates, complete with timeframe filtering (`7 Days`, `30 Days`, `90 Days`, `All Time`) and trend indicators.
- **Course Creator & Catalog Manager:**
  - Table/list of courses with status toggles (`Draft` vs. `Published`), enrollment counts, completion rates, and pricing/access tier (`Free`, `Certificate Included`, `Partner Tier`).
  - **Full Course Creator Modal / Drawer:** Create new courses or edit existing ones—set title, category, summary, level, estimated hours, learning objectives, cover visual, modules, chapters, text/diagram/takeaway blocks, multiple-choice quiz questions, and certificate pass mark—then publish directly into the live course state.
  - **Live Student Preview:** Preview how a chapter and quiz render to learners before publishing.
- **Learner Directory & Progress Inspector:**
  - Searchable and filterable list of learners showing enrolled courses, progress bars, average quiz scores, and certificate status.
  - **Learner Inspector Drawer/Modal:** View a specific learner's completed chapters, quiz scores, reflection notes, and issued certificates.
- **Finances Ledger:**
  - Breakdown of revenue across course enrollments, certificate credentials, and ministry donations.
  - Filterable transaction table (`Completed`, `Pending`, `Refunded`), receipt inspection modal, and CSV export action.

---

## 4. Certificate Preview & Verification (`/certificate`)

- **Automatic Eligibility Engine:** Evaluates whether the learner has completed the required chapters and met or exceeded the course's passing quiz score threshold.
- **Scenario Controls (for Demo/Testing):** Include quick preset toggles and editable fields (learner name, course title, score, completion status) so it is easy to test passing, borderline passing, failing score, and incomplete chapter states.
- **Formal Printable Certificate Layout:** Styled certificate view with ministry branding, learner name, course title, completion date, quiz score, signature block, unique credential code, and `@media print` styling so it prints cleanly.
- **Credential Lookup Modal:** Allows entering or checking a credential ID to verify course completion details.
- **Requirements Deficit View:** When a learner isn't eligible yet, clearly lists what is still needed (remaining chapters or higher quiz score) with a direct button back to the Course Reader.

---

## Suggested Project Structure

```text
src/
├── data/
│   └── mockData.js              # Seed courses, chapters, quiz questions, learners, transactions
├── state/
│   └── AcademyContext.jsx       # Shared state & actions across all 4 pages
├── components/
│   ├── Navbar.jsx               # Top navigation across views
│   └── DiagramCard.jsx          # Reusable visual diagram/image card for lessons
├── pages/
│   ├── LandingPage.jsx          # Page 1: Public landing page & course catalog
│   ├── CourseReader.jsx         # Page 2: Distraction-free reader, notes & chapter quiz
│   ├── AdminDashboard.jsx       # Page 3: KPIs, course builder, learners & finances
│   └── CertificatePreview.jsx   # Page 4: Eligibility check, printable certificate & lookup
└── App.jsx                      # Router/view shell + context provider