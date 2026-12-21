# WotSocial — Feature Audit, Gaps & Enhancement Plan

> Audited against `main`, `origin/feat/landing-page` (updated landing page, logos, sample video, Gemini retry), and `origin/dev` (in-app notifications bell & 90-day inbox).
> Every item below is **Open** and grouped by area and priority so it can be worked through incrementally.

**Status legend:** `[ ] Open` · `[~] In Progress` · `[x] Done`
**Priority legend:** `P0` Critical / broken, legal, or security-UX gap · `P1` High-value feature gap · `P2` Polish & future enhancement

---

## Summary Snapshot

| Area | Open Tasks | Key Gaps Found |
| --- | ---: | --- |
| 1. Landing Page, Legal & Public Site | 15 | Missing Terms, Privacy, Cancellation/Refund, Cookie & Data Deletion pages; missing studios/connectors & FAQ; hardcoded year; no 404 |
| 2. SEO, AEO & Core Landing Files | 11 | No `public/robots.txt`, `sitemap.xml`, `llms.txt`, `og-image.png`, favicons, `site.webmanifest`, `security.txt`, JSON-LD, or meta tags |
| 3. Auth, Security & Team Accounts | 10 | No UI for password change (even on first-boot forced change), sessions, or audit log; no signup/invites/RBAC |
| 4. Core Platform & Deployment | 8 | `api/index.ts` doesn't mount `createApiApp()` (Vercel API 404s); no in-process scheduler for local/self-hosted runs |
| 5. Backend-Without-UI Features | 5 | Google Ads API, TikTok publish, and YouTube publish have full backends + tests but no UI |
| 6. Data Consistency & Persistence | 7 | Media Library & Trends Vault use browser storage instead of server DB; `Integrations.tsx` splits state from token vault |
| 7. Studio & Channel Enhancements | 10 | Scheduler bypasses server publisher & governance approvals; Twitter/LinkedIn drop media; missing bulk actions & DnD |
| 8. UI/UX, Consistency & Bugs | 9 | 58 raw `alert()`/`confirm()` dialogs; 7 pages ignore `activeBrandChanged`; unguarded `new URL()`; contrast & icon bugs |
| 9. Docs, Testing & DX | 5 | `README.md` still references Firebase & port `3000`; missing E2E tests & Node `engines` field |

---

## 1. Landing Page, Legal & Public Site (`src/pages/Home.tsx`, `src/App.tsx`, `public/landing/`)

> Note: `feat/landing-page` already replaced placeholder `picsum.photos` images with custom UI sample cards, added `public/landing/logos/*.svg` (8 logos) and `public/landing/sample.mp4`, header anchor navigation (`Features`, `Workflow`, `Connectors`, `Agents`), 3-step workflow, 9 feature cards, connector marquee, and a footer. The items below cover what is **still missing**.

### Legal, Policy & Compliance Pages
- [ ] **[P0] Add Privacy Policy page (`/privacy`)** — `Status: Open`
  - Cover data collected, third-party integrations (Meta, Google, WhatsApp, TikTok, YouTube, WordPress, Shopify, AI providers), token encryption, retention (e.g., 90-day notifications), cookies/analytics (`@vercel/analytics`), GDPR/CCPA rights, and contact email. Required for Meta/Google/TikTok OAuth app review.
- [ ] **[P0] Add Terms of Service page (`/terms`)** — `Status: Open`
  - Cover acceptable use, user responsibilities for connected social/ad accounts, BYOK API key terms, third-party platform compliance, liability limits, termination, and governing law.
- [ ] **[P0] Add Cancellation & Refund Policy page (`/refund`)** — `Status: Open`
  - Cover subscription/plan cancellation steps, effective dates, billing cycles, refund eligibility windows, non-refundable AI/ad spend charges, and support contact process.
- [ ] **[P1] Add Data Deletion Instructions page (`/data-deletion`)** — `Status: Open`
  - Explicitly required by Meta (Facebook/Instagram/WhatsApp) App Review. Explain how users disconnect accounts and request full data removal (plus an optional callback endpoint).
- [ ] **[P1] Add Cookie Policy page (`/cookies`) & consent banner** — `Status: Open`
  - Disclose `@vercel/analytics` and localStorage/session usage; gate non-essential analytics behind consent where legally required (EU/UK/etc.).
- [ ] **[P2] Add Acceptable Use Policy (`/acceptable-use`)** — `Status: Open`
  - Outline anti-spam rules (especially for WhatsApp broadcasts, Instagram DM automation, and automated posting) and prohibited AI content uses.

### Landing Page Content, UX & Routing
- [ ] **[P0] Align CTA copy with actual account model** — `Status: Open`
  - Clarify self-hosted sign-in vs public signup (`Get started` currently routes to `/login`, where only a seeded admin account exists). Add signup/waitlist or self-host quick-start modal if public signup isn't ready.
- [ ] **[P1] Add legal, docs & support links to the footer** — `Status: Open`
  - Expand `Home.tsx` footer with **Legal** (`Terms`, `Privacy`, `Cancellation & Refund`, `Cookie Policy`, `Data Deletion`), **Resources** (Docs, GitHub, Changelog, Contact/Support), and replace hardcoded `© 2026 WotSocial` with `new Date().getFullYear()`.
- [ ] **[P1] Add missing studios & connectors to `Home.tsx`** — `Status: Open`
  - Currently missing: **Google Ads**, **YouTube**, **TikTok**, **Claude MCP Connector**, **Governance (Approvals & Spend Caps)**, **Analytics**, **In-App Notifications**, **Trends Vault**, **Media Vault**, and AI engines (**Gemini**, **Claude**, **Seedance**, **HeyGen**). Add their logos under `public/landing/logos/` too.
- [ ] **[P1] Add FAQ section (structured for users & AEO)** — `Status: Open`
  - Direct, concise Q&A pairs covering what WotSocial is, BYOK keys, supported platforms, security/encryption, self-hosting (SQLite/Postgres), approvals/spend caps, and cancellation/refunds — paired with matching `FAQPage` JSON-LD (see §2).
- [ ] **[P1] Add Security, BYOK & Governance trust section** — `Status: Open`
  - Highlight AES-256-GCM encrypted token vault, server-side approval gates, daily/monthly spend caps, audit logging, rate limiting, and self-hostability.
- [ ] **[P1] Add Contact / Support page (`/contact`) or drawer** — `Status: Open`
  - Provide support email, issue tracker link, security reporting link, and optional contact form.
- [ ] **[P2] Add Pricing / Open-Source Comparison or Self-Host section** — `Status: Open`
  - Clearly distinguish free/open-source self-hosting vs any hosted/managed plans (aligning with the Cancellation & Refund Policy).
- [ ] **[P2] Add a custom 404 Not Found page (`*` catch-all route in `App.tsx`)** — `Status: Open`
  - Unknown paths currently render a blank screen inside `<Routes>`. Add a friendly 404 screen linking back to `/` and `/dashboard` (and `public/404.html` fallback for static hosts).
- [ ] **[P2] Add Changelog / Status link & interactive product demo** — `Status: Open`
  - Let visitors preview real interactive studio tabs or a short product tour without needing to sign in first.

---

## 2. SEO, AEO (Answer Engine Optimization) & Core Landing Files (`index.html`, `public/`)

> Note: Currently `public/` only contains `landing/logos/*.svg` and `landing/sample.mp4`. None of the standard SEO, AEO, PWA, or discovery files exist yet.

- [ ] **[P0] Add complete SEO, Open Graph & Twitter meta tags in `index.html`** — `Status: Open`
  - Add `<meta name="description">`, `<meta name="robots" content="index, follow">`, `<link rel="canonical">`, `theme-color`, Open Graph (`og:title`, `og:description`, `og:type`, `og:url`, `og:site_name`, `og:image`, `og:image:alt`), and Twitter Card (`twitter:card="summary_large_image"`, `twitter:title`, `twitter:description`, `twitter:image`).
- [ ] **[P0] Add favicons & social share image in `public/`** — `Status: Open`
  - `public/favicon.svg`, `public/favicon.ico`, `public/apple-touch-icon.png` (180×180), `public/icon-192.png`, `public/icon-512.png`, and `public/og-image.png` (1200×630). Link them from `index.html`.
- [ ] **[P0] Add `public/robots.txt`** — `Status: Open`
  - Allow crawling public landing/legal pages (`/`, `/terms`, `/privacy`, `/refund`, `/cookies`, `/data-deletion`, `/contact`), disallow private app & API routes (`/api/`, `/dashboard`, `/agents`, `/settings`, `/login`), and point to `Sitemap: https://<domain>/sitemap.xml`. Explicitly decide policy for AI crawlers (`GPTBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`).
- [ ] **[P0] Add `public/sitemap.xml`** — `Status: Open`
  - List every canonical public URL with `<lastmod>`, `<changefreq>`, and `<priority>` (and optionally generate it dynamically during `vite build`).
- [ ] **[P1] Add `public/llms.txt` & `public/llms-full.txt` (AEO)** — `Status: Open`
  - Provide clean, structured Markdown summaries of WotSocial (what it does, supported channels, studios, architecture, deployment, pricing/open-source model, legal & docs links) so AI answer engines cite accurate information.
- [ ] **[P1] Add JSON-LD structured data (`<script type="application/ld+json">`)** — `Status: Open`
  - Include `Organization`, `WebSite`, `SoftwareApplication` (category, OS, offers/license, featureList), and `FAQPage` schemas for rich search results and AEO extraction.
- [ ] **[P1] Add `public/site.webmanifest` (PWA Web Manifest)** — `Status: Open`
  - Configure `name`, `short_name`, `description`, `start_url`, `display`, `theme_color`, `background_color`, and app icons.
- [ ] **[P1] Add `public/.well-known/security.txt`** — `Status: Open`
  - Provide responsible disclosure `Contact`, `Expires`, `Preferred-Languages`, and `Policy` URL.
- [ ] **[P1] Add per-route meta tags & pre-rendering / SSR head injection** — `Status: Open`
  - Since this is a Vite SPA serving one `index.html`, crawlers and link previews on `/terms`, `/privacy`, `/refund`, etc. all see the same `<title>` and `<meta>`. Add route-level document head management + build-time prerendering (or `server.ts` HTML injection) for public routes.
- [ ] **[P2] Optimize landing media & Core Web Vitals** — `Status: Open`
  - `public/landing/sample.mp4` is ~1.1 MB with `preload="auto"` and no `poster`. Add a compressed WebP/JPG `poster` image, switch to `preload="metadata"` (or intersection-observer lazy playback), and add WebM fallback if helpful. Verify Lighthouse LCP/CLS/INP.
- [ ] **[P2] Add `public/humans.txt` & `public/ads.txt` placeholder note (if applicable)** — `Status: Open`
  - Credit maintainers/stack in `humans.txt`, and verify accessibility/semantic HTML landmark hierarchy (`<h1>` once, proper `<header>`, `<nav>`, `<main>`, `<footer>`, `aria-label`s) for both screen readers and answer engines.

---

## 3. Auth, Security & Team Accounts (`src/pages/Profile.tsx`, `src/pages/Login.tsx`, `src/server/authRoutes.ts`)

- [ ] **[P0] Build Change Password UI & enforce `mustChangePassword`** — `Status: Open`
  - `authRoutes.ts` implements `POST /api/auth/change-password`, `GET /api/auth/password-policy`, and returns `mustChangePassword: true` for the auto-generated first-boot admin password — and `Login.tsx` promises users must change it — yet **no UI calls these endpoints**.
  - Add a password-change form in `Profile.tsx` and a blocking/prompting banner or modal immediately after login when `mustChangePassword` is true.
- [ ] **[P0] Make `Profile.tsx` actually persist profile edits** — `Status: Open`
  - `handleSave()` currently runs a fake `setTimeout` and discards `displayName`, `organization`, and avatar `photoURL`. Add a backend `PATCH /api/auth/profile` endpoint + DB columns and wire `Profile.tsx` to persist changes and refresh `auth.currentUser`.
- [ ] **[P1] Add Active Sessions & "Sign out everywhere" UI** — `Status: Open`
  - Wire `GET /api/auth/sessions` and `POST /api/auth/sessions/revoke-all` (already built in `authRoutes.ts`) into `Profile.tsx` so users can inspect devices/IPs/expiry and revoke sessions.
- [ ] **[P1] Add Audit Log viewer page / tab** — `Status: Open`
  - Wire `GET /api/auth/audit` (already built in `authRoutes.ts`, workspace-scoped for admins and self-scoped for users) with filtering by action, actor, brand, and date.
- [ ] **[P1] Add User Registration / Admin Invite & Team Management** — `Status: Open`
  - Only the single seeded admin account exists. Add invite/create/deactivate user flows, workspace member list, and role assignment (`admin`, `reviewer`, `editor`, `viewer`) to power `Governance` approval roles in multi-user teams.
- [ ] **[P1] Add Forgot / Reset Password flow** — `Status: Open`
  - Provide password reset tokens (via configurable SMTP/email provider or CLI fallback for self-hosters) and `/forgot-password` / `/reset-password` routes.
- [ ] **[P1] Fix hardcoded role/AI labels in `Profile.tsx`** — `Status: Open`
  - Replace static `"Enterprise Admin Active"` / `"Workspace Owner"` badges with the actual `user.role`, and stop hardcoding `"Google Gemini 3.1 AI"`.
- [ ] **[P2] Evaluate `httpOnly` cookie sessions + CSRF protection** — `Status: Open`
  - `src/auth.ts` stores bearer tokens in `localStorage`. Provide an optional/default `httpOnly; SameSite=Lax; Secure` cookie session mode to reduce XSS token theft risk.
- [ ] **[P2] Move AI provider keys (Gemini/Claude) into encrypted server vault (optional toggle)** — `Status: Open`
  - Currently stored in plaintext `localStorage` in the browser, meaning keys must be re-entered per device/browser and cannot be used by server-side cron/agent jobs. Offer per-brand/per-user encrypted server storage via `crypto.ts`.
- [ ] **[P2] Add optional 2FA / TOTP (MFA)** — `Status: Open`
  - Protect admin accounts controlling live ad budgets and social accounts.

---

## 4. Core Platform, Deployment & Ops (`api/`, `server.ts`, `src/server/`)

- [ ] **[P0] Wire `createApiApp()` into Vercel serverless entrypoint (`api/index.ts`)** — `Status: Open`
  - `vercel.json` rewrites `/api/(.*)` to `/api/index`, but `api/index.ts` only mounts `cronApp` (`/api/cron`). All other `/api/*` endpoints will 404 on Vercel until `api/index.ts` mounts `createApiApp()` (and handles serverless DB/media constraints).
- [ ] **[P1] Add built-in scheduler tick for local & self-hosted deployments** — `Status: Open`
  - `server.ts` only runs `pruneExpired()` daily; `publishDuePosts()` and `advanceVideoJobs()` only run when `/api/cron` is hit externally. Add an opt-in interval (e.g., `ENABLE_LOCAL_CRON=true`, every 1–5 min) so scheduled posts and video renders progress automatically outside Vercel.
- [ ] **[P1] Consolidate SQLite/Postgres schema initialization** — `Status: Open`
  - Table creation is split between `src/db/db.ts` (8 `CREATE TABLE` statements) and `src/server/store.ts` (36 `CREATE TABLE` statements). Consolidate into a single versioned migration runner to eliminate drift between SQLite and PostgreSQL.
- [ ] **[P1] Add System Health & Observability panel for admins** — `Status: Open`
  - `/api/health` and `/api/metrics` already exist on the server but have no UI. Surface storage driver status (`local` vs `S3`), OAuth/webhook readiness, token vault key mode (`env-key` vs `local-dev-key`), `CRON_SECRET` status, and recent request/error metrics.
- [ ] **[P1] Add Docker / `docker-compose.yml` for 1-command self-hosting** — `Status: Open`
  - Include app container + optional PostgreSQL + persistent volume for `.media/` and `wotsocial.db` (or Postgres).
- [ ] **[P2] Add explicit webhook setup & diagnostics view** — `Status: Open`
  - Show the exact computed callback URL, verification status, recent `webhook_events` delivery log, and signature-error troubleshooting for Meta Lead Ads, Instagram DMs, and WhatsApp receipts.
- [ ] **[P2] Add OAuth connectors for X/Twitter, LinkedIn, Google & TikTok** — `Status: Open`
  - `src/server/oauthRoutes.ts` currently only implements Meta OAuth (`/meta/*`), even though `.env.example` lists `TWITTER_CLIENT_ID`, `LINKEDIN_CLIENT_ID`, `GOOGLE_CLIENT_ID`, and `TIKTOK_CLIENT_KEY`.
- [ ] **[P2] Add background job queue / retry with backoff** — `Status: Open`
  - Move long-running agent runs, video polling, bulk WhatsApp sends, and scheduled post retries onto a durable queue with exponential backoff and dead-letter visibility.

---

## 5. Existing Backend APIs Missing Frontend UI

- [ ] **[P1] Build Google Ads Studio UI (`/google-ads`)** — `Status: Open`
  - `src/server/googleAdsRoutes.ts` and `src/server/googleAdsClient.ts` already implement connection verification, account listing, campaign creation (with rollback & spend cap enforcement), keyword match types, and performance metrics — and tests pass — but there is **no page or sidebar link**. Today users can only export Google Ads CSV files from Content Generator / Agent Studio.
- [ ] **[P1] Wire TikTok publishing UI in `VideoStudio.tsx`** — `Status: Open`
  - `POST /api/video/tiktok/publish` and its backend status/connection routes exist (`src/server/videoPlatformRoutes.ts`), but `VideoStudio.tsx` has no UI to connect TikTok or publish videos/drafts.
- [ ] **[P1] Wire YouTube publishing UI in `VideoStudio.tsx`** — `Status: Open`
  - `POST /api/video/youtube/publish` exists (`src/server/videoPlatformRoutes.ts`), including visibility control and title trimming, but `VideoStudio.tsx` has no UI to connect YouTube or upload videos.
- [ ] **[P2] Add publishing history & cross-platform status view** — `Status: Open`
  - Expose records from `instagram_publications`, `video_publications`, and scheduled publish outcomes (remote IDs, permalinks, errors) in one unified feed.
- [ ] **[P2] Wire WordPress/Shopify connection shortcuts directly from Studios** — `Status: Open`
  - Improve discoverability from `BlogStudio.tsx`, `PosterStudio.tsx`, and `Dashboard.tsx` with inline setup drawers or deep links to the exact section of `Integrations.tsx`.

---

## 6. Data Consistency, Persistence & Token Vault

- [ ] **[P0] Unify `Integrations.tsx` with server-side encrypted token vault** — `Status: Open`
  - `Integrations.tsx` tells users that Twitter, LinkedIn, Facebook, and Instagram tokens are saved "to enable automatic publishing for your connected brands", yet it writes them only to browser `localStorage`.
  - Meanwhile `publisher.ts` reads Facebook/Instagram from per-brand DB `platform_connections`, and reads Twitter/LinkedIn only from server **env vars** (`TWITTER_API_KEY`, `LINKEDIN_ACCESS_TOKEN`, `LINKEDIN_PERSON_URN`) — completely ignoring what users enter in the UI.
  - Move all social platform tokens into per-brand encrypted `platform_connections` with connection-test buttons and clear masked status indicators.
- [ ] **[P0] Switch `Scheduler.tsx` "Publish Now" to server-side `publisher.ts`** — `Status: Open`
  - `Scheduler.tsx` calls client-side `socialPostingService.ts` (uses `localStorage` tokens, fails on CORS, and bypasses server-side `assertPublishable()` governance approvals). Route manual "Publish Now" through an authenticated server endpoint sharing `publisher.ts` logic.
- [ ] **[P1] Wire `MediaLibrary.tsx` to server `/api/media` (`media_assets` + `mediaStore.ts`)** — `Status: Open`
  - `MediaLibrary.tsx` currently persists uploads only in browser IndexedDB/`localStorage` as base64 data URLs. Those assets are lost across devices and **cannot be fetched by Instagram, Meta Ads, or WhatsApp** (which require HTTP URLs). Migrate uploads/reads/deletes to `/api/media` with real progress bars, tags, folders, and size validation.
- [ ] **[P1] Persist Trends Vault in the backend DB** — `Status: Open`
  - `TrendsVault.tsx` and `dbAdapter.ts` store saved trends only in browser `localStorage` (`wot_saved_trends_v1`). Add a `saved_trends` table and `/api/trends` CRUD endpoints scoped by `user_id` and `brand_id`.
- [ ] **[P1] Fix `TrendsVault.tsx` brand filtering bug** — `Status: Open`
  - `TrendsVault.tsx` renders a `BrandSelector` (`selectedBrandId`), but `filteredTrends` ignores `selectedBrandId` and shows trends from all brands. Filter by `selectedBrandId` (or add an "All Brands" toggle).
- [ ] **[P1] Stop silent `localStorage` fallbacks hiding API failures in `dbAdapter.ts`** — `Status: Open`
  - `safeApiFetch()` silently falls back to `null` / `localStorage` when API calls fail, which can create confusing split-brain state between DB and browser. Surface real errors with clear retry/offline indicators.
- [ ] **[P2] Remove leftover `localStorage` draft coupling (`draftTopic`)** — `Status: Open`
  - Pass selected topics/pillars from `BrandStrategy.tsx` and `TrendsVault.tsx` to `ContentGenerator.tsx` via URL query params or React Router state so deep links and multiple tabs work cleanly.

---

## 7. Studio & Channel Feature Enhancements

- [ ] **[P0] Integrate Governance approval status directly into `Scheduler.tsx`** — `Status: Open`
  - `Scheduler.tsx`'s `handleApprove()` sets `status: 'scheduled'` directly via `updatePost()` without checking or updating `/api/governance/approvals`. Display pending/approved/rejected badges, rejection reasons, "Submit for review" actions, and block direct scheduling when brand policy requires approval.
- [ ] **[P1] Persist publish errors, remote IDs & permalinks on `posts`** — `Status: Open`
  - `publisher.ts` logs failures to the server console and sets `status = 'failed'`, discarding the error reason. Store per-platform outcomes (JSON or join table) so `Scheduler.tsx` shows *why* a post failed and offers a 1-click **Retry** button.
- [ ] **[P1] Add media attachment support for X/Twitter & LinkedIn publishing** — `Status: Open`
  - `publisher.ts` currently posts text-only for X/Twitter and sends `shareMediaCategory: 'NONE'` for LinkedIn, silently dropping attached images/videos.
- [ ] **[P1] Enhance `Scheduler.tsx` calendar workflow** — `Status: Open`
  - Add drag-and-drop rescheduling across days, Week & Day views, explicit timezone selector/display, quick-add post directly from a calendar date cell, and bulk actions (approve, reschedule, delete).
- [ ] **[P1] Make `Analytics.tsx` cover all connected channels & exportable reports** — `Status: Open`
  - Add Google Ads, YouTube, TikTok, and organic post metrics alongside Meta Ads/Instagram.
  - Fix the duplicate `metaApi.insights()` call in `Analytics.tsx` (`demo` is fetched inside `Promise.allSettled` and then fetched a second time as `byAge` without actually passing an age/gender breakdown param!).
  - Replace `runAgent('site_analysis', ...)` hack for AI analytics interpretation with a dedicated analytics-insights agent prompt, and add CSV/PDF report export.
- [ ] **[P2] Add automated recurring content campaigns / evergreen recycling** — `Status: Open`
  - Use `brands.automation_settings` (`mode: 'auto'`, `postsPerPeriod`, `periodUnit`) on the server to actually auto-generate suggested/scheduled drafts on a cadence instead of storing the fields passively.
- [ ] **[P2] Add Lead CRM pipeline stages, notes, reminders & CSV export** — `Status: Open`
  - Expand `LeadManagementStudio.tsx` with Kanban/status drag-and-drop, follow-up notes/activity timeline, tags, bulk export, and webhook/email notifications for new leads.
- [ ] **[P2] Add WhatsApp contact opt-in/opt-out management & delivery analytics** — `Status: Open`
  - Track opt-in consent, unsubscribe keywords, failed delivery reasons, and reply inbox inside `WhatsAppStudio.tsx`.
- [ ] **[P2] Add Instagram DM rule testing simulator & comment-to-DM triggers** — `Status: Open`
  - Allow previewing keyword matching before going live and extending beyond DMs to post comment triggers.
- [ ] **[P2] Add Content Generator templates, brand voice diff & multi-language support** — `Status: Open`
  - Let users save reusable prompt templates, inspect why a draft matches/diverges from Brand DNA, and generate localized variants across languages.

---

## 8. UI/UX Consistency, Accessibility & Bugs

- [ ] **[P0] Guard `new URL()` calls in `Brands.tsx` and `BlogStudio.tsx`** — `Status: Open`
  - `Brands.tsx:121` (`new URL(brand.websiteUrl).hostname`) and `BlogStudio.tsx:196` (`new URL(wordpress.siteUrl).hostname`) throw uncaught exceptions if a URL lacks `https://`, crashing the entire page into `ErrorBoundary`. Reuse the safe `try { ... } catch` pattern from `MetaAdsStudio.tsx`.
- [ ] **[P0] Sync `activeBrandChanged` across all workspace pages** — `Status: Open`
  - Switching brands in the top navbar `BrandSelector` does **not** update: `Scheduler.tsx`, `ContentGenerator.tsx`, `AgentStudio.tsx`, `TrendsVault.tsx`, `MediaLibrary.tsx`, `BrandStrategy.tsx`, and `Integrations.tsx`. Add listeners or lift `activeBrandId` into a shared React Context (`BrandContext`).
- [ ] **[P1] Replace 58 native browser `alert()` / `confirm()` / `prompt()` dialogs** — `Status: Open`
  - Replace raw browser dialogs across `Brands`, `BrandSetup`, `ContentGenerator`, `Scheduler`, `MediaLibrary`, `TrendsVault`, `InstagramStudio`, `WhatsAppStudio`, and `MCPConnectorStudio` with accessible toast notifications and confirmation modal components in `src/components/ui.tsx`.
- [ ] **[P1] Remove duplicate `BrandSelector` instances from individual pages** — `Status: Open`
  - `Layout.tsx` already displays a persistent `BrandSelector` in the top navbar (as `Governance.tsx` notes). Remove redundant pickers on `Dashboard`, `Analytics`, `TrendsVault`, `MediaLibrary`, `ContentGenerator`, `InstagramStudio`, `MetaAdsStudio`, `LeadManagementStudio`, `PosterStudio`, `BrandStrategy`, etc., keeping only one clear source of truth.
- [ ] **[P1] Fix contrast & icon color bugs in `Dashboard.tsx`** — `Status: Open`
  - Brand Strategy Hub card uses `bg-accent` with `text-ink-4` copy (low contrast) and a `text-accent` icon on `bg-accent` (invisible icon).
  - Green `Leads CRM` and `WhatsApp` quick-link tiles switch to `hover:bg-accent` (violet) instead of matching their green semantic color.
  - Replace hardcoded `localStorage` widget reads once Media Library & Trends Vault are backed by server APIs.
- [ ] **[P1] Add command palette (`Cmd+K`) & global quick-search** — `Status: Open`
  - With 20+ routes/studios, a `Cmd+K` launcher to jump between studios, brands, posts, and leads would dramatically improve navigation speed.
- [ ] **[P2] Standardize all pages on `src/components/ui.tsx` primitives** — `Status: Open`
  - Newer pages (`Analytics`, `Governance`, `PosterStudio`, `Notifications`) use `PageHeader`, `Card`, `Banner`, `EmptyState`, and `LoadingPage`; older pages (`Dashboard`, `Brands`, `Profile`, `TrendsVault`, `MediaLibrary`, `Integrations`) use ad-hoc Tailwind cards and loading strings.
- [ ] **[P2] Add Dark Mode support** — `Status: Open`
  - Leverage CSS custom properties in `src/index.css` to support `light`, `dark`, and `system` themes.
- [ ] **[P2] Audit keyboard navigation, focus states & ARIA labels** — `Status: Open`
  - Check icon-only buttons, modals (`PostPreviewModal`), dropdowns (`BrandSelector`), and tables for accessible labels, Escape-to-close, focus trapping, and mobile touch targets.

---

## 9. Documentation, Testing & Developer Experience

- [ ] **[P0] Update `README.md` to match the real architecture** — `Status: Open`
  - Remove outdated Firebase setup instructions (`Firebase Project`, `FIREBASE_SERVICE_ACCOUNT_JSON`) and `via.placeholder.com` hero/screenshots.
  - Update default port from `3000` to `3050`.
  - Document SQLite (default) vs PostgreSQL (`DATABASE_URL`), `ENCRYPTION_KEY`, first-boot admin credentials flow, all current studios (Agent, Video, Poster, Blog, Meta Ads, Google Ads, IG, WhatsApp, CRM, MCP, Governance, Notifications), and the Node `>=22` requirement.
- [ ] **[P1] Add `"engines": { "node": ">=22" }` to `package.json`** — `Status: Open`
  - Matches `better-sqlite3@13.2.0` so developers and CI immediately see the required Node version (including Node 26 compatibility).
- [ ] **[P1] Review & resolve remaining npm 12 `allowScripts` warnings / vulnerabilities** — `Status: Open`
  - Review blocked install scripts (`esbuild@0.27.3`, `esbuild@0.25.12`, `fsevents@2.3.3`, `protobufjs@7.6.6`) and run `npm audit` triage for the reported 6 vulnerabilities.
- [ ] **[P2] Add frontend component & E2E tests (Playwright)** — `Status: Open`
  - Backend integration tests are strong (10 suites after merging `feat/landing-page` + `dev`), but there are no UI/E2E tests covering landing page -> legal pages -> login -> forced password change -> brand setup -> post creation -> approval -> scheduling -> analytics.
- [ ] **[P2] Add CI workflow (`.github/workflows/ci.yml`)** — `Status: Open`
  - Run `npm run lint`, `npm run build`, and `npm test` on PRs across Node 22 & 24/26.

---

## Suggested Implementation Order

1. **Stabilize & Fix P0 Bugs:** `api/index.ts` Vercel wiring, `Change Password` / `mustChangePassword` UI, `Profile.tsx` real persistence, `new URL()` guards, `activeBrandChanged` context sync, `Integrations.tsx` token vault unification, and `Scheduler.tsx` server publishing + governance integration.
2. **Complete Landing Page, Legal & SEO/AEO:** Add `/privacy`, `/terms`, `/refund`, `/data-deletion`, `/cookies`, `/contact`, 404 route; add `robots.txt`, `sitemap.xml`, `llms.txt`, `site.webmanifest`, `security.txt`, favicons, `og-image.png`, JSON-LD (`Organization`, `SoftwareApplication`, `FAQPage`), FAQ section, missing studios/connectors, and updated `README.md`.
3. **Complete Backend-Ready Features:** Google Ads Studio UI, TikTok & YouTube publishing controls in `VideoStudio.tsx`, active sessions & audit log UI, and server-backed Media Library & Trends Vault.
4. **Polish & Scale:** Replace `alert()`/`confirm()` with toasts/modals, add `local` cron option, drag-and-drop calendar, unified `ui.tsx` styling, dark mode, Docker Compose, and E2E/CI automation.
