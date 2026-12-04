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