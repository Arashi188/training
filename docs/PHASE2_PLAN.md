# Phase 2 Plan (Lumen)

## Audit (current)
- Vite+React+TS, Tailwind v4, HashRouter, zustand persist (`lumen:v1`), lucide-react. Feature folders: `app/`, `features/{catalog,reader,dashboard,cart}`, `data/`, `lib/`, `store/`, `types/`.
- Working: structured block reader + inline quizzes, catalog/detail with URL filters, cart/coupons/checkout mock (`lib/checkout.ts`), dashboard/streak/time, persistence wrapper.
- Gaps: root redirects to catalog (no landing), no auth/accounts/routes/marketing/static pages, no per-user scoping, no onboarding/my-courses/orders/account/certificates, filter labels weak, free courses treated as owned, thin seed content, no covers/SEO/error handling.

## Changes (in place)
- Bump storage to `lumen:v2` (discard v1). Refactor store to per-user data + guest cart merge on login/signup; keep reader/quiz/block/cart-coupon/checkout logic.
- New route map + layouts: Marketing, Auth (split), App, Reader layouts with guards/redirects (`next=`) and role-aware nav/footer.
- Catalog/detail fixes: labeled filters + removable chips, `CourseCover` (deterministic SVG/gradient), instructor avatars, free-as-enrollment (not owned), sticky purchase card, related courses.
- Content: ensure every course fully readable post-purchase (>=6 lessons, 300+ words, takeaway+quiz, >=2 chapters) or reduce catalog to 6; reading times from real counts.

## Additions
- `lib/auth/AuthService.ts` interface + `LocalAuthService` (PBKDF2/WebCrypto per-user salt, 400–800ms latency, remember-me session, demo seeding `demo@lumen.app`/`Demo1234!` with populated data) and UI-only auth hook/context.
- Auth pages: login/signup/forgot/reset with validation, strength meter, demo account + demo reset link.
- Public/marketing: landing (all required sections, live quiz, hero built from components, stats from seed), about/faq/contact/terms/privacy, 404.
- App pages: onboarding, upgraded dashboard, my-courses, orders + printable receipt, account (profile/security/preferences/data export/delete), certificates at 100%.
- Polish: toasts/error boundary/skeletons/empty states, per-route titles/meta/OG/theme-color/favicon, focus/skip-link/a11y, responsive 360/768/1440, README updates (demo data, swap backend/Paystack, replace-before-launch).

## Build order
1) Audit+plan, routes/layouts, auth+per-user store+v2. 2) Auth/protected/onboarding/demo seed. 3) Landing/marketing/static. 4) Catalog/cover/detail/ownership. 5) Content expansion. 6) App pages/receipts/certs. 7) Polish+a11y+SEO+README; `npm run build` each phase.
