# SendQuote — Page-by-Page Verification (2026-12-25, pre-deploy)

Local checkout `~/workspace/code-review/sendquote`, after the 5 fix workstreams.
Method: enumerated `src/app/**/page.tsx` (41 pages), production build, `next start`
on localhost:3123, curled every public/protected/dynamic route unauthenticated,
extracted `<title>`, scanned HTML for error/old-copy markers, and followed every
unique internal `href` found in rendered HTML. No login/signup, no push/deploy.

## Verdict

**No deploy blockers found in page rendering.** All public pages return 200 with
sane titles/content, all protected pages 307 → `/login` (no 500s), invalid public
quote token 404s correctly. Remaining items are minor (listed at the end) plus
deploy-time checks that cannot be done locally (real env vars, real Supabase data,
password-reset email round-trip).

## Build

| Attempt | Result |
|---|---|
| `next build`, no env | ❌ Compiled + TypeScript OK, then prerender of `/admin/logs` failed: `NEXT_PUBLIC_SUPABASE_URL is not set` (expected — no `.env.local` in this checkout) |
| `next build` with placeholder `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy` | ✅ Exit 0, compiled 46s, TS 17s, 74/74 static pages generated |
| Rebuild after the 4 tiny copy fixes below | ✅ Exit 0, 74/74 static pages |
| `next start` with only the two public vars | ❌ 500 on every route: instrumentation hook throws `[Config] Missing required environment variables: SUPABASE_SERVICE_ROLE_KEY` — **deploy env must set all three** (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) |
| `next start` with all three (dummy values) | ✅ Serves correctly; results below |

Note: `NEXT_PUBLIC_*` values are baked in at build time — the placeholder
Supabase URL appears in local HTML, as expected. Production build must run with
the real values (Vercel env), not reuse this local `.next`.

### Route table (from build output, abridged to pages)

- Static ○: `/`, `/about`, `/analytics`, `/blog`, `/changelog`, `/clients`,
  `/comparisons` + 7 `vs-*`, `/contact`, `/dashboard`, `/docs`, `/faq`,
  `/features`, `/forgot-password`, `/invoices`, `/login`, `/onboarding`,
  `/portal`, `/pricing`, `/privacy`, `/quotes`, `/quotes/new`, `/settings`,
  `/signup`, `/terms`, `/update-password`, `/_not-found`, `/sitemap.xml`,
  `/robots.txt`
- SSG ●: `/blog/[slug]` → ai-quote-generation-2026, increase-quote-acceptance-rate,
  buyer-intent-tracking-guide, why-interactive-quotes-win
- Dynamic ƒ: `/admin`, `/admin/logs`, `/admin/users`, `/invoices/[id]`,
  `/portal/[token]`, `/q/[token]`, `/quotes/[id]`, `/quotes/[id]/edit`,
  `/auth/callback`, `/auth/confirm`, `/manifest.json`, `/opensearch.xml`,
  plus 44 `/api/*` routes. Middleware (Proxy) active.

Dashboard list pages being static ○ is fine — middleware gates them (verified
307 below); data loads client-side after auth.

## Page checklist (unauthenticated curl, production build)

### Marketing / public

| Route | Status | Title / notes |
|---|---|---|
| `/` | 200 ✅ | SendQuote — AI-Powered Quoting for Indian Businesses. Prices in HTML: ₹0/₹499/₹999 only |
| `/pricing` | 200 ✅ | Pricing: Starter Free, Growth ₹499/mo, Pro ₹999/mo \| SendQuote (double "\| SendQuote" fixed, see below). ₹499/₹999/₹4,990 present, no old prices |
| `/features` | 200 ✅ | Features: AI Quoting, GST Invoices, Deal Rooms & e-Signature… |
| `/faq` | 200 ✅ | FAQ: GST Invoicing, AI Quotes & Pricing Questions Answered |
| `/about` | 200 ✅ | About SendQuote: AI-Powered Quoting & Invoicing for Indian SMBs |
| `/contact` | 200 ✅ | Contact \| SendQuote |
| `/docs` | 200 ✅ | ⚠️ No page metadata — falls back to site title. Body is client accordion (H1 "Documentation" is SSR; section text is not in initial HTML) |
| `/changelog` | 200 ✅ | Changelog: Product Updates & New Features |
| `/comparisons` | 200 ✅ | SendQuote vs Competitors \| Honest Comparison \| SendQuote (redundant suffix, cosmetic) |
| `/comparisons/vs-better-proposals` | 200 ✅ | SendQuote vs Better Proposals \| SendQuote Comparison |
| `/comparisons/vs-pandadoc` | 200 ✅ | SendQuote vs PandaDoc \| … |
| `/comparisons/vs-proposify` | 200 ✅ | SendQuote vs Proposify \| … |
| `/comparisons/vs-qwilr` | 200 ✅ | SendQuote vs Qwilr \| … |
| `/comparisons/vs-refrens` | 200 ✅ | SendQuote vs Refrens \| … (new page) |
| `/comparisons/vs-whatsapp-excel` | 200 ✅ | SendQuote vs WhatsApp + Excel + PDF \| … (new page) |
| `/comparisons/vs-zoho` | 200 ✅ | SendQuote vs Zoho Invoice / Zoho Books \| … (new page) |
| `/blog` | 200 ✅ | Blog: AI Quoting Tips & Sales Strategies for Indian SMBs |
| `/blog/ai-quote-generation-2026` | 200 ✅ | …Closing Deals 5x Faster in 2026 (marketing claim, see notes) |
| `/blog/increase-quote-acceptance-rate` | 200 ✅ | 10 Proven Ways to Increase Your Quote Acceptance Rate |
| `/blog/buyer-intent-tracking-guide` | 200 ✅ | Buyer Intent Tracking for B2B Sales: Complete Guide 2026 |
| `/blog/why-interactive-quotes-win` | 200 ✅ | Why Interactive Quotes Close 3x Faster Than PDFs (marketing claim) |
| `/privacy` | 200 ✅ | Privacy Policy \| SendQuote |
| `/terms` | 200 ✅ | Terms of Service \| SendQuote |
| `/sitemap.xml` | 200 ✅ | 24 URLs after removing 1 dead blog slug (fixed below); all listed URLs verified 200 except that one |
| `/robots.txt` | 200 ✅ | Disallows /api/, /dashboard/, /quotes/, /settings/, /login; AI crawlers allowed; sitemap referenced |
| `/manifest.json`, `/opensearch.xml` | 200 ✅ | |
| `/llms.txt` and `/api/llmstxt` | 200 ✅ | Pricing correct: Growth ₹499/mo or ₹4,990/yr, Pro ₹999/mo or ₹9,990/yr, save ~17%; "Stripe is NOT supported" |
| `/api/health` | 503 ⚠️ local-only | `{"status":"degraded","database_reachable":false}` after ~7.8s — expected with dummy Supabase; **verify 200 on production after deploy** (smoke-test script greps for `ok`, which this payload does not contain — check that script) |
| `/this-page-does-not-exist-xyz` | 307 → `/login` ⚠️ | Unknown URLs redirect to login instead of showing the 404 page (middleware treats any non-public path as protected). UX/SEO wart, not a blocker |

### Auth

| Route | Status | Notes |
|---|---|---|
| `/login` | 200 ✅ | ⚠️ No page metadata (site title) |
| `/signup` | 200 ✅ | ⚠️ No page metadata (site title) |
| `/forgot-password` | 200 ✅ | ⚠️ No page metadata. Sends `resetPasswordForEmail` → `/auth/callback?next=/update-password` |
| `/update-password` | 307 → `/login` (unauth) | Not in middleware `PUBLIC_PATHS`. Intended flow sets a recovery session server-side first (`/auth/callback` code exchange, `/auth/confirm` verifyOtp), so middleware should pass with the cookie. But a hash/implicit-flow link landing directly here would be bounced to login and lose the hash. **Verify a real reset email end-to-end after deploy.** |
| `/onboarding` | 200 ✅ (unauth) | Public in middleware by design; wizard renders without session — confirm it can't write data unauthenticated (API-side, out of scope here) |
| `/auth/callback` (no code) | 307 → `/login?error=auth_failed` ✅ | |
| `/auth/confirm` (no token) | 307 → `/login?error=confirmation_failed` ✅ | |

### Dashboard / admin (unauthenticated — must redirect, not 500)

| Route | Status |
|---|---|
| `/dashboard`, `/quotes`, `/quotes/new`, `/quotes/[id]`, `/quotes/[id]/edit` | 307 → `/login` ✅ |
| `/clients`, `/invoices`, `/invoices/[id]`, `/analytics`, `/settings`, `/portal` | 307 → `/login` ✅ |
| `/admin`, `/admin/users`, `/admin/logs` | 307 → `/login` ✅ |
| `/portal/[token]` (invalid) | 307 → `/login` ✅ (portal is behind auth, unlike `/q/`) |

Authenticated rendering of these pages was **not** tested (no login allowed in
this task) — they compile, prerender, and gate correctly.

### Public quote

| Route | Status | Notes |
|---|---|---|
| `/q/[token]` invalid token | 404 ✅ | "not found" page, `X-Robots-Tag: noindex, nofollow, noarchive`, security headers present. Valid-token rendering needs real data — verify post-deploy with a test quote |

### Internal links

Every unique internal `href` in rendered public HTML (30 links: nav, footer,
blog/comparison cards, legal, auth) returned 200, **except** `/noscript.css`
→ 307 `/login`: the file exists in `public/` and is referenced from root layout
`<noscript>`, but the middleware matcher doesn't exclude `.css`, so unauthenticated
no-JS visitors get a login redirect instead of the stylesheet. Minor; fix is
adding `css` to the matcher exclusion (not done — src change beyond copy).

## Copy contradiction scan (src grep)

Canonical (src/lib/plans.ts): Starter free 5 quotes + 5 AI/mo · Growth ₹499/mo
(₹4,990/yr) · Pro ₹999/mo (₹9,990/yr) · annual = 2 months free ≈ save ~17%.

| Pattern | Result |
|---|---|
| `₹199`, `199`, `6,499`, `16,499`, `6499`, `16499` | ✅ None anywhere in src |
| `Save 20%` / `saves ~20%` | ⚠️ One hit: docs page "Annual billing saves ~20%" contradicting canonical ~17% (and the same page's FAQ). **Fixed** (below) |
| `75%` | ✅ Only a Tailwind `max-w-[75%]` class and a health-score threshold — no marketing claim |
| `+35%` | ✅ None |
| Free limit 50 / "50 quotes" | ✅ None; free = 5 quotes + 5 AI generations stated consistently everywhere checked |
| Salesforce | ✅ Only honest negatives: "Salesforce is on the roadmap, not live" (about, features, FAQ, llms.txt) |
| Stripe | ✅ Only honest negatives for SendQuote ("Stripe is not supported", Razorpay instead) + competitor facts (PandaDoc/Qwilr support Stripe/PayPal — legitimate comparison content) |
| Other % claims | Blog: "recover 20%+ of ghosted quotes", "5x faster", "3x faster" headlines — unsubstantiated marketing claims in blog content; owner call, not a contradiction |
| Hardcoded ₹ amounts | All match canonical ₹0/₹499/₹999/₹4,990/₹9,990, except competitor approximations (~₹5,900/yr Refrens, ~₹749/mo Zoho Books) which are labelled "approx./verify" with Dec 2026 check dates |

## Tiny fixes applied during this check (copy/link only, then rebuilt ✅)

1. `src/app/(marketing)/docs/page.tsx:253` — "Annual billing saves ~20%" →
   "Annual billing is 2 months free (save ~17%)" (canonical wording).
2. `src/app/sitemap.ts` — removed `/blog/ai-quoting-for-indian-freelancers`
   (in sitemap but no such post; URL 404s).
3. `src/app/layout.tsx` — OG + Twitter description had duplicated phrases
   ("in about a minute with AI… collect e-signatures, collect e-signatures")
   → cleaned sentence (2 occurrences).
4. `src/app/(marketing)/pricing/page.tsx:13` — metadata title ended
   "| SendQuote" and the root template appended another → rendered
   "…Pro ₹999/mo | SendQuote | SendQuote". Removed the suffix from the
   page title (OG title kept). Verified after rebuild.

## Minor / non-blocking notes for post-deploy

1. Unknown URLs 307 → `/login` instead of 404 (middleware). Consider letting
   unmatched paths fall through to `not-found.tsx`.
2. `/noscript.css` blocked by middleware for unauthenticated visitors (matcher
   doesn't exclude `.css`).
3. Missing page metadata/titles: `/docs`, `/login`, `/signup`,
   `/forgot-password`, `/onboarding` (all show the generic site title).
   `/comparisons` title has a redundant "| SendQuote" suffix.
4. `/docs` section content is client-rendered accordion — weak for SEO/AI
   crawlers; H1 only in initial HTML.
5. Blog marketing claims (5x/3x faster, 20%+ recovery) — keep or soften, owner call.
6. `package.json` smoke-test greps `/api/health` for `ok`; health payload is
   `{"status":"degraded"|...}` — align the script with the real payload.
7. `/api/health` took ~7.8s to fail against an unreachable DB — check timeout
   behaviour in production.

## Must verify at/after deploy (can't be done locally)

- Vercel env has real `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` (missing service key = site-wide 500).
- `/api/health` returns healthy against the real database.
- Password-reset email round-trip lands on `/update-password` with a session.
- A real `/q/[token]` quote renders, signs, and pays (Razorpay test/live).
- Authenticated dashboard/admin pages render with real data.
- Supabase migrations from the fix workstreams applied before/with deploy
  (per `docs/security-lockdown-apply-20261225.md`).
