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