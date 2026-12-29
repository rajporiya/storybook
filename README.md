# StoryBook

A family storytelling platform built with React + Tailwind + MUI + TanStack Router (frontend) and Node/Express + MongoDB + Redis (backend).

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
Requires MongoDB and Redis running locally.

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
