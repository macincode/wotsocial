# In-App Notifications

WotSocial includes a persistent, tenant-scoped in-app notification system with a header notification bell dropdown, a 90-day `/notifications` inbox page with search and filters, and event triggers across the main backend modules.

---

## 1. Storage & Retention

- **Table (`src/server/store.ts`):** `notifications` with columns `id`, `user_id`, `brand_id`, `type`, `severity`, `title`, `message`, `link`, `dedupe_key`, `metadata`, `read_at`, and `created_at`.
- **Indexes:** `idx_notif_user`, `idx_notif_brand`, and `idx_notif_read`.
- **90-day retention (`src/server/notifications.ts`, `src/server/sessions.ts`):**
  - `listNotifications()` defaults to `days = 90` (clamped `1–90`) and queries `created_at >= cutoffIso`.
  - `pruneOldNotifications(90)` runs inside `pruneExpired()` on server boot and every 24 hours (`server.ts`) to delete rows older than 90 days.
- **Deduplication:** Passing a `dedupeKey` to `createNotification()` suppresses duplicate inserts while an unread notification with the same `dedupe_key` already exists (used for daily spend alerts and hourly login lockouts).
- **Non-blocking:** `createNotification()` catches database errors internally and logs a warning so notification writes never fail publishing, webhooks, or auth flows.

---

## 2. Tenancy & Visibility

- `visibilityScope()` in `src/server/notifications.ts` enforces access boundaries:
  - **`user` role:** Sees notifications addressed to `user_id` or brand-level notifications (`user_id IS NULL`) belonging to brands where `brands.user_id` matches the signed-in user.
  - **`admin` role:** Sees workspace-wide brand notifications as well as notifications addressed to them directly.
  - When `brandId` is supplied as a filter, routes verify ownership first via `assertOwnsBrand()`.
- `markNotificationRead()` and `markAllNotificationsRead()` apply the same `visibilityScope()` check so a user cannot mark another tenant's notifications as read.

---

## 3. API Endpoints

Mounted at `/api/notifications` in `src/server/app.ts` (`src/server/notificationRoutes.ts`):

| Method & Path | Purpose | Query / Body Parameters |
|---|---|---|
| `GET /api/notifications` | List notifications within the 90-day window | `brandId`, `status` (`all` \| `unread` \| `read`), `unreadOnly`, `severity` (`all` \| `info` \| `success` \| `warning` \| `error`), `category` (`all` \| `publishing` \| `governance` \| `leads` \| `video` \| `security`), `search`, `days` (`1–90`), `limit` (`1–200`), `offset` |
| `POST /api/notifications/:id/read` | Mark a single notification as read | — |
| `POST /api/notifications/read-all` | Mark all visible unread notifications as read | Optional `brandId` (body or query) |

`GET /api/notifications` returns:
```json
{
  "notifications": [],
  "unreadCount": 0,
  "total": 0,
  "hasMore": false,
  "retentionDays": 90
}
```

---

## 4. Wired Module Triggers

| Module | Source File | Event Types | Link |
|---|---|---|---|
| Scheduled Publishing | `src/server/publisher.ts` | `post.published`, `post.failed` | `/schedule` |
| Governance (Approvals) | `src/server/governance.ts` | `approval.requested` (via `notifyApprovers`, excluding requester), `approval.decided` (to requester) | `/governance` |
| Governance (Spend Caps) | `src/server/governance.ts` | `spend.warning`, `spend.exceeded` (daily-deduped per brand & state) | `/governance` |
| Inbound Webhooks | `src/server/webhookRoutes.ts` | `lead.captured` (Meta Lead Forms & IG DM capture), `whatsapp.reply`, `whatsapp.failed`, `instagram.dm_error` | `/leads`, `/whatsapp-marketing`, `/instagram-marketing` |
| AI Video Generation | `src/server/videoGenRoutes.ts` | `video.completed`, `video.failed` | `/video-studio` |
| Instagram Direct Publish | `src/server/instagramRoutes.ts` | `instagram.published`, `instagram.failed` | `/instagram-marketing` |
| TikTok & YouTube Publish | `src/server/videoPlatformRoutes.ts` | `video.published` | `/video-studio` |
| WordPress Blog Publish | `src/server/contentRoutes.ts` | `blog.published` | `/blog-studio` |
| WhatsApp Broadcasts | `src/server/whatsappRoutes.ts` | `whatsapp.broadcast` | `/whatsapp-marketing` |
| Auth & Security | `src/server/authRoutes.ts` | `auth.lockout` (hourly-deduped), `auth.password_changed` | `/profile` |

---

## 5. Web UI

### Header Notification Bell (`src/components/NotificationBell.tsx`)
- Mounted next to `BrandSelector` in `src/components/Layout.tsx`.
- Displays a live unread badge (`99+` cap).
- Dropdown includes **All / Unread** toggle, manual refresh, **Mark all read**, severity icons, relative timestamps, click-to-mark-read + navigate to `link`, and a sticky **View all notifications** button routing to `/notifications`.
- Polls every 60s while the tab is visible, refreshes on `focus`, `activeBrandChanged`, and `notificationsUpdated` events (with a 10s automatic-fetch cooldown).

### 90-Day Notifications Page (`src/pages/Notifications.tsx`)
- Routed at `/notifications` in `src/App.tsx` and linked under **SETTINGS → Notifications** in `src/components/Layout.tsx`.
- Supports:
  - Debounced search (`400ms`) across title, message, and event type
  - Filters for **Read status**, **Severity**, **Module**, **Date range** (`90`, `30`, `7`, or `1` day), and **Brand**
  - **Reset filters**, **Mark read**, **Open** target route, **Mark all read**, and **Load older notifications** pagination

---

## 6. Rate Limiting & Graceful `429` Handling

- **Backend (`src/server/rateLimit.ts`, `src/server/app.ts`):**
  - `apiLimiter` skips `GET /notifications` reads so background polling does not block or fail due to traffic on other endpoints.
  - `notificationReadLimiter` applies a separate `600` requests/minute limit (`RATE_LIMIT_NOTIFICATIONS` env override) to `GET /api/notifications`.
  - Rate-limit `max` thresholds evaluate `process.env.RATE_LIMIT_*` dynamically at request time.
- **Frontend (`src/services/notificationsApi.ts`, `NotificationBell.tsx`, `Notifications.tsx`):**
  - Deduplicates concurrent identical `GET /api/notifications` requests (`inflightRequests`) and caches responses for 4s (cleared on `markRead` / `markAllRead`).
  - Tracks shared `429` cooldown windows (`sharedRateLimitedUntil`) using `Retry-After` / `retryAfterSeconds`.
  - On `429`, both the bell dropdown and `/notifications` page preserve existing items, show an amber countdown banner/notice instead of a red error, and automatically retry once the countdown reaches zero.

---

## 7. Verification

- TypeScript check: `npm run lint` (`tsc --noEmit`) — passed
- Production build: `npm run build` (`vite build`) — passed
- Test suite: `npm test` (`vitest run`) — 9/9 test files, 230/230 tests passed, including:
  - `tests/notifications.test.ts` (auth, tenancy isolation, read/read-all, deduplication, 90-day retention & pruning, search, filters, pagination, approval & scheduled publish triggers)
  - `tests/observability.test.ts` (separate `600/min` notification read rate limiter)
