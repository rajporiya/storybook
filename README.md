# StoryBook

A family storytelling platform built with React + Tailwind + MUI + TanStack Router (frontend) and Node/Express + MongoDB + Redis + Socket.IO (backend).

## Git hooks
Install the root dependencies once to enable Husky:
```
npm install
```
Before each commit, Husky runs the frontend and backend builds, including TypeScript checks.
You can run the same checks manually with `npm run check`.

## Frontend
```
cd frontend
npm install
npm run dev
```

## Backend
```
cd backend
cp .env.example .env
npm install
npm run dev
```
Requires MongoDB and Redis running locally. The backend now also uses `socket.io`, `qrcode` and `web-push` (installed via `npm install`).

## Admin panel
The administrator area is separate from normal family accounts.

- Sign in at `http://localhost:5173/admin/login`
- Dashboard: `http://localhost:5173/admin`
- Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` in `backend/.env`
- The development defaults are `admin@zippix.local` / `admin12345`

Administrators can manage families, users and every content record: memories, loved ones,
albums, timelines, capsules, library photos and questions. Family ownership and member roles
are managed from the Families and Users sections.

Storage limits are managed from **Users** and **Storage**: each user row shows real storage
usage, and the storage button lets an administrator raise a user's limit in megabytes. The
Storage page shows per-family usage analytics, largest media files and lets admins set a family
storage cap. The family's shared cap is the highest of the plan default (1 GB Free, 100 GB
Premium), the family cap and any member cap. Uploads that would exceed the cap are rejected with
a clear message.

The **Operations** section of the admin panel adds:

- **Payments** — Razorpay orders, paid/pending status, revenue totals and a monthly revenue chart.
- **Memory books** — every generated book with status, rebuild, share link toggle/copy and delete.
- **Audit log** — automatic record of every successful admin create, update, delete and support action.
- **Support tools** (Users row) — sign in as a user (2-hour impersonation token), force logout all
  sessions, and suspend/reactivate an account. Suspended accounts cannot sign in and active tokens
  stop working immediately.

## Notifications and email

The notification bell is backed by MongoDB and live-updates over Server-Sent Events.

- In-app notifications are created for new memories, hearts, comments, versions, questions and answers.
- The family head (or an admin) can add a member from **Invite**: enter the person's name, email and
  password, and StoryBook creates their account, joins them to the family, and emails them the login details.
  If the email already belongs to a StoryBook account, use the invite link/code instead.
- A background scheduler (runs hourly, plus once shortly after boot) creates notifications for:
  - capsules that have reached their opening date;
  - loved ones whose birthday is today.
- Weekly digest emails are opt-in per user from **Settings → What reaches you**.
- Capsule, birthday and new-member emails are sent when SMTP is configured.

Configure email in `backend/.env` (see `.env.example`):

```
APP_URL=http://localhost:5173
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-user
SMTP_PASS=your-smtp-password
EMAIL_FROM=StoryBook <no-reply@example.com>
EMAIL_DIGESTS=true
```

For Gmail, use an App Password instead of your account password:

```
SMTP_SERVICE=gmail
SMTP_USER=you@gmail.com
SMTP_PASSWORD=xxxx xxxx xxxx xxxx
```

`SMTP_SERVICE` makes Nodemailer use the provider's defaults, and `SMTP_PASSWORD` is accepted
as an alias for `SMTP_PASS`.

If `SMTP_HOST` is empty, the app keeps working: in-app notifications still appear, the invite
screen shows the new member's login details so the family head can share them directly, and
the invite link/code can still be used to join. Install the new dependency with:

```
cd backend
npm install
```

Notification routes: `GET /api/notifications`, `POST /api/notifications/:id/read`,
`POST /api/notifications/read-all`, `GET/PATCH /api/notifications/preferences`, and the
SSE stream at `GET /api/notifications/stream?token=<JWT>`.

## AI Story Assistant

The composer’s old static writing prompts are replaced by a real AI assistant. Add **one**
provider key to `backend/.env` and restart the server:

```
OPENAI_API_KEY=sk-...
# or
GEMINI_API_KEY=...
```

Optional model overrides: `OPENAI_MODEL` (default `gpt-4.1-mini`) and `GEMINI_MODEL`
(default `gemini-2.5-flash`).

What it does:

- **Improve** — streams a warmer, clearer rewrite of the draft into the textarea. Facts, names and
  dates are preserved, and “Restore my words” brings the original back.
- **Ask me more** — generates three follow-up questions about the memory; tap one to add it and
  answer in your own words.
- **Summarize answers** — on the Questions page, streams a three-paragraph keepsake chapter woven
  from the family’s answered questions.

Endpoints (JWT-protected):

- `POST /api/ai/polish` — SSE stream (`start`, `delta`, `done`, `error`).
- `POST /api/ai/questions` — JSON `{ questions: string[] }`.
- `POST /api/ai/chapter-summary` — SSE stream; optional `{ chapter }` body.

The backend calls the provider with native `fetch`, so there is no SDK and no new dependency. The
streams pass through the Vite dev proxy. If no key is configured the endpoints return `503` with a
setup hint, which the UI shows inline instead of failing silently.

When both keys are present, OpenAI is used. Drafts and answers are only sent to the configured
provider when someone clicks an AI action.

## Memory books

**Dashboard → Memory book** turns a family's memories, answered questions and loved ones into a
printed-style keepsake with a cover, foreword, table of contents, year (or member) chapters, a Q&A
section, a loved-ones section and page numbers. Every book can be downloaded as a PDF and read on
a private share link.

- Chapters are grouped by the year a memory was added, or by the family member who told it.
- When an AI provider is configured, the foreword and chapter introductions are written by it;
  otherwise warm templates are used. Books are never blocked by a missing or slow provider.
- Rendering runs after the API responds (`202`), so the composer returns immediately. The page
  polls until the book becomes `ready`. A failed book can be rebuilt from the bookshelf.
- Books are snapshots: rebuild to include later memories. Share links are random 48-character
  tokens and can be turned off (and rotated) from the bookshelf.

PDFs are written to `backend/storage/books/` (git-ignored) rather than MongoDB, together with a
JSON snapshot of the book's content; only metadata and stats live in the database, so a book can
hold far more photo data than MongoDB's 16 MB document limit would allow. The PDF writer in
`backend/src/services/pdf.ts` is dependency-free, like the AI service: A4 pages, Helvetica base-14
fonts, JPEG photos and page numbers, with no `pdfkit`/`puppeteer` install.

Endpoints:

- `GET /api/family/books`, `POST /api/family/books`
- `GET /api/family/books/:id`, `GET /api/family/books/:id/pdf`
- `POST /api/family/books/:id/rebuild`, `PATCH /api/family/books/:id/share`, `DELETE /api/family/books/:id`
- Public, unauthenticated: `GET /api/public/books/:token` and `GET /api/public/books/:token/pdf`

Frontend routes: `/dashboard/memory-book` and `/share/book/:token`.

## Advanced feature set

### Phase 1 — Voice Story Studio, QR audio books, guest links
- **AI Voice Story Studio** (`/dashboard/voice`): browser recording (`MediaRecorder`), upload to the media pipeline, AI transcription (`POST /api/ai/transcribe`), and streamed story versions — *Polished story* and *Narrative story* (`POST /api/ai/story`). Each voice note keeps audio, transcript and versions, can be saved as a memory with the recording attached, and can be attached to loved ones or family questions. Transcripts are searchable from the top search bar and Voice Studio.
- **QR Audio Memory Books**: when AI/voice notes exist, memory books include a *The voices* chapter with transcripts. The PDF now draws vector QR codes (no new image dependency) on the cover, on every chapter opener, beside every voice note and on the closing page. Each QR opens the public share page (`/share/book/:token#chapter-N` or `#voice-<id>`) where audio players + transcripts are rendered. `GET /api/family/books/:id/qr` returns the QR as a PNG data URL for the dashboard.
- **Guest contributions without login** (`/guest/:token`): family admins create expiring, usage-limited guest links with an optional prompt and allowed kinds (voice, photo, text) in **Invite → Guest contribution links**. Relatives record/upload in the browser with no account; submissions are queued for approval (`/api/family/guest-invites/contributions`). Approving creates a memory (and voice note) in the family library. Guest links also expose a downloadable/shareable QR.

### Phase 2 — Media pipeline, semantic archive search, realtime
- **Smart media pipeline**: `POST /api/media/sign` issues a short-lived HMAC-signed upload token; `POST /api/media/upload` (token) or `POST /api/media` (JWT) stores compressed photos/audio on disk (`backend/storage/media`), deduplicates by SHA-256, extracts EXIF capture dates, stores thumbnails, enforces the family storage limit and serves files via `GET /api/media/:id` with HTTP Range support (audio/video streaming). Media bytes count toward the existing Free 1 GB / Premium 100 GB shared quota. The admin **Storage** page and **Operations** page include media stats and missing-file cleanup.
- **Semantic search & “Ask my family archive”** (`/dashboard/archive`): memories, transcripts, questions, loved ones, capsules, timelines and albums are embedded (OpenAI `text-embedding-3-small` or Gemini `text-embedding-004`) into `ArchiveChunk` records. `POST /api/ai/archive/search` returns meaning-based results with citations; `POST /api/ai/archive/ask` streams an answer grounded only in retrieved entries, with numbered sources linking to the originals. Keyword search is used automatically when no AI key is configured. New content is indexed in the background and can be rebuilt from the UI or admin Operations.
- **Real-time collaboration (Socket.IO)**: the dashboard holds one authenticated Socket.IO connection. Live notifications, memory created/updated/deleted events (hearts, comments, @mentions), guest submissions, wall approvals, chat messages, typing indicators and online presence update without refresh. SSE notifications remain as a fallback. Vite proxies `/socket.io` in development.

### Phase 3 — Billing, family tree, PWA, event walls, security & trust
- **Subscriptions, coupons & Razorpay webhooks**: signed-in families can choose monthly/yearly recurring plans (`POST /api/payments/subscribe`) or a lifetime upgrade; coupons/gift codes (`Coupon`, `/api/payments/validate-coupon`) apply to both. `POST /api/payments/verify` handles order and subscription signatures. Razorpay webhooks (`POST /api/payments/webhook`, raw body + HMAC signature) process `payment.captured`, `payment.failed`, `subscription.activated/charged/cancelled/halted` and `refund.processed`. Invoices (`Invoice`) are listed in Settings, families can cancel at period end (`POST /api/payments/cancel`), and the scheduler downgrades lapsed subscriptions.
- **Interactive family tree**: searchable, zoomable tree now exports **GEDCOM** (`GET /api/family/tree/gedcom`), imports GEDCOM to match existing members and set relations (`POST /api/family/tree/gedcom`), and exports a printable **PDF tree** (`GET /api/family/tree/pdf`).
- **PWA + Web Push**: `frontend/public/manifest.webmanifest` (installable, shortcuts, Web Share Target that prefills the composer), `sw.js` service worker (offline shell, push notifications, notification clicks) and VAPID push (`GET /api/notifications/push/key`, `POST /api/notifications/push/subscribe`). The Settings page has a one-tap “Push notifications on this device” toggle.
- **Event / occasion QR walls** (`/dashboard/events` and public `/wall/:token`): create a wedding/birthday/reunion wall, share its QR, and guests post photos, voice wishes or messages without an account. Posts can be held for approval, approved/hidden by the family, and turned into a shared album in one click.
- **Auth & security upgrades**: rate limiting on auth endpoints, forgot/reset password (`/reset-password`), email verification (`/verify-email`) with resend, change password, logout-all-devices, TOTP two-factor authentication with QR setup (`/auth/2fa/*`), Google OAuth login (`/api/auth/google` — configure `GOOGLE_CLIENT_ID/SECRET`), and token refresh (`POST /api/auth/refresh`).
- **Engagement & Indian-market touches**: daily activity streak, “On this day” memories, birthday/anniversary moments on the dashboard, trial-ending reminders, “On this day” notifications, locale preference (English/Hindi/Gujarati/Marathi/Tamil) and language-aware AI transcription prompts. UPI works through Razorpay checkout.
- **Trust, safety & compliance**: families can publish memories to Our Stories with automatic AI/keyword moderation; readers can heart and report stories and report shared books. Public-stories page loads real published stories. The family Settings page can download a full ZIP archive (`GET /api/family/export`) and delete the account (ownership transfer or full family cascade). Guest uploads/walls are rate-limited.

### New admin panel pages
- **Analytics** (`/admin/analytics`): DAU/WAU/MAU, activation funnel, weekly signup cohorts, feature adoption counters, trials ending in 48 hours and inactive-30-day accounts.
- **Moderation** (`/admin/moderation`): open reports (take down / dismiss), public story review (approve / reject / delete) and pending guest-contribution oversight.
- **Subscriptions & coupons** (`/admin/billing`): recurring subscription list with cancel-at-period-end, coupon/gift-code CRUD, and invoices.
- **Operations & team** (`/admin/operations`): integration health, failed memory-book rebuilds, media cleanup, archive reindex, feature flags, announcements/broadcasts (in-app banner + email), and role-based admin accounts (Super admin / Support / Moderator / Finance) gated in `middleware/admin.ts`. Support tools: reset a user's password, add support notes, extend trials.

### New data models
`VoiceNote`, `MediaAsset`, `GuestInvite`, `GuestContribution`, `ArchiveChunk`, `Subscription`, `Coupon`, `Invoice`, `EventWall`, `PublicStory`, `Report`, `PushSubscription`, `AdminUser`, `Announcement`, `FeatureFlag`; `Memory` adds `visibility`, `voiceNoteId`; `User` adds `emailVerified`, TOTP fields, `googleId`, `avatar`, `locale`, `phone`, `supportNotes`, `lastActiveAt`; `Family` adds billing fields and per-family flags.

### New environment variables
See `backend/.env.example` for the full list (`RAZORPAY_WEBHOOK_SECRET`, `PREMIUM_MONTHLY_PAISE`, `PREMIUM_YEARLY_PAISE`, `VAPID_*`, `GOOGLE_CLIENT_ID/SECRET`, `MEDIA_DIR`, `MEDIA_SIGN_SECRET`, `OPENAI_TRANSCRIBE_MODEL`, `OPENAI_EMBEDDING_MODEL`, etc.). Everything degrades gracefully when a provider is not configured: the UI shows a clear hint and keyword search/photo uploads continue to work.

## Admin panel 2.0 — support, growth, security & operations

### Tier 1 — highest impact
- **Family 360° workspace** (`/admin/families/:id`, linked as “Open 360°” from the Families table): members with roles/last activity/2FA status, storage meter with plan + custom cap, counts (memories, voices, loved ones, albums, timelines, capsules, library, questions, books, media, guest links, pending guest posts, public stories, open reports), payments + invoices + subscription, books, activity timeline, support notes, feature-flag overrides and risk score. One-click actions: extend trial, set family storage cap, gift Premium (days or lifetime), send warning (notification + email), reset a member’s password (temporary password shown to share securely), suspend/reactivate, list + revoke device sessions, transfer family ownership (super), add family tasks, add support notes and turn a note into a follow-up task.
- **Campaigns & delivery log** (`/admin/campaigns`): template-based email / web-push / both campaigns with audience preview (built-in audiences + saved segments), test send, immediate send, scheduling, cancel, retry, per-campaign stats (targeted/sent/failed/push/opens via tracking pixel). Every email sent by the backend is logged in `EmailLog` (sent / failed / skipped / opened) with filters and one-click resend. Hidden resend API: `POST /api/admin/email-log/:id/resend`.
- **Admin AI Copilot** (`Ask Copilot` in the admin top bar): read-only natural-language questions over a live platform snapshot (KPIs, risk families, storage, open alerts, jobs, pending reviews) using the existing AI provider; degrades with a clear message when no AI key is configured.
- **Revenue & subscription intelligence** (`/admin/billing`): MRR, ARR, ARPU, estimated LTV, churn rate, paying families, lifetime upgrades, monthly revenue chart, editable live prices (`PUT /api/admin/payments/pricing` — checkout picks them up immediately), dunning queue (unpaid orders with reminder emails), paid order refunds (Razorpay), and the Razorpay **webhook event log with replay**.
- **Security center** (`/admin/security`): automatic suspicious-activity alerts (repeated failed logins, rapid signups, guest-link/wall spam bursts), resolved history, per-family heuristic risk scores with reasons, recent sign-in events with IP/device, failed-login table, admin IP allowlist (`PUT /api/admin/security/settings`, enforced in `middleware/admin.ts`) and a device-session lookup with per-device revoke.
- **RBAC permission grid + admin 2FA**: per-admin module permissions (`view` / `edit` per module, or `all`) saved from Operations via `PATCH /api/admin/team/:id/permissions` and enforced by `requireAdmin`; database admin accounts can enrol TOTP 2FA with QR + 8 one-time recovery codes (`/api/admin/me/2fa/*`), used at admin login.

### Tier 2 — strong additions
- **Durable job queue & health console**: Mongo-backed job queue polled by a worker (`services/jobs.ts`) for book builds, archive reindexing, campaigns, scheduled reports and webhook replays with retries/backoff. Operations page shows DB/Redis latency, uptime, memory, scheduler last run, queue stats, failed-job retry/run-now/cancel, maintenance mode (`PUT /api/admin/ops/maintenance`, enforced on normal APIs), and JSON backups (`POST /api/admin/ops/backups`, stored in `backend/storage/backups`, downloadable).
- **Media manager & storage forecast** (`/admin/media`): gallery of every uploaded file with thumbnails/audio previews, filters, multi-select bulk delete, families at 60%+ with average daily upload and projected days-to-full, and storage configuration view.
- **Moderation workflow upgrade** (`/admin/moderation`): AI image moderation (OpenAI multimodal moderation) + text moderation on public stories, guest links and walls; report actions for take-down, **warn family**, **suspend owner** and dismiss; appeals queue (`/api/public/appeals`, accept republishes story appeals); guest-link/wall policy rules (max photos, max audio seconds, block links, hold for approval, blocked terms); moderator activity stats from the audit log.
- **Feature flags 2.0**: global on/off, percentage rollout (deterministic per family), plan targeting, specific family IDs, scheduled enable (scheduler), kill switch, and change history. Per-family overrides live in the Family 360° workspace. Evaluation in `services/flags.ts`, exposed to families via `GET /api/family/features`.
- **Saved segments + bulk operations** (`/admin/campaigns` & APIs under `/api/admin/segments`): rule-based saved segments (plan, inactive days, storage %, trial ending days, signup window, min members, has voice notes) with live preview, bulk email, storage grant, trial extension and CSV export; CSV import for users and families (`POST /api/admin/segments/import-csv`).
- **DSAR & compliance center** (`/admin/compliance`): public request intake (`POST /api/public/data-requests`), admin queue, one-click export ZIP (`services/family-export.ts`), one-click erasure via `cascadeDeleteFamily` with a certificate of erasure file, request rejection, and retention policy (`PUT /api/admin/compliance/retention`) enforced hourly by the scheduler for pending/rejected guest media, audit logs and login events.
- **Onboarding & sales pipeline** (`/admin/pipeline`): per-family activation checklist (signed up → first memory → invited → first voice note → paid), stage counts, high-touch flag (paid but no memories), follow-up tasks (also shown in the family workspace), and a demo/concierge request queue (`POST /api/public/demo-requests`).

### Tier 3 — nice to have
- **Print keepsake orders** (`/admin/print-orders`): queue for memory books, canvases and acrylic prints with customer + shipping address, amount, payment reference, status workflow, tracking number and notes.
- **Scheduled reports & localisation manager** (`/admin/reportsched`, `/admin/localisation`): daily/weekly/monthly KPI reports (CSV + PDF via `services/reports.ts`, emailed to recipients when SMTP is configured, with a public read-only snapshot at `/report/:token`), and a translation-string manager per locale with language adoption stats.
- **Admin command palette** (Ctrl/⌘ K in the admin top bar): search families, users, memories and books (`GET /api/admin/search`) plus quick links and “Ask Copilot about this”.
- **Audit upgrades**: before/after scalar snapshots on PATCH/DELETE, field-by-field diff viewer, date-range + admin-email filters and CSV export (`/api/admin/audit-log?format=csv`). Impersonation now shows a persistent “Support session” banner with remaining time and an “Exit to admin” button; device sessions are revocable from Settings and the security center.

### New admin data models
`UserSession`, `LoginEvent`, `SecurityAlert`, `EmailLog`, `NotificationCampaign`, `Segment`, `Job`, `DataRequest`, `Task`, `DemoRequest`, `PrintOrder`, `Appeal`, `ScheduledReport`, `ReportRun`, `Translation`, `Setting`, `WebhookEvent`; `AdminUser` adds `permissions` + `recoveryCodes`; `FeatureFlag` adds rollout/plans/family targeting/schedule/history; `AuditLog` adds `before`/`after`; `User` adds `recoveryCodes`; `EmailLog` stores the sent text for resend.

### Public endpoints used by the new admin tools
`GET /api/public/email/open/:token` (tracking pixel), `POST /api/public/appeals`, `POST /api/public/data-requests`, `POST /api/public/demo-requests`, `GET /api/public/reports/:token` (report snapshot).
