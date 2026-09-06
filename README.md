# WebProfileIFA — Backend

NestJS API backing [Ilham Firman Ashari's portfolio site](../WebProfileIFA-FrontEnd). Serves public content (posts, projects, courses & materials, education, skills, experience, certifications, class schedule), a thesis-supervision (bimbingan) system for the lecturer's own advisees, and exposes an authenticated admin API for managing all of it — backed by SQLite via Prisma.

## Stack

- **Framework:** NestJS 11
- **Database:** SQLite, via Prisma ORM
- **Auth:** JWT (`@nestjs/jwt` + Passport) for the admin panel, with password login and Google ID token verification for "Sign in with Google"
- **Scheduled jobs:** `@nestjs/schedule` — cron sweeps run every 5 minutes to auto-cancel no-show bimbingan bookings and send the H-2/H-1 student reminder emails below, plus a daily sweep for the no-activity and missing-quota admin/student reminders
- **File uploads:** `multer`-based endpoints for course-material PDFs (account-gated download, handled by the frontend) and PNG/JPG content images, both size-limited
- **Security:** `helmet`, CORS restricted to the configured frontend origin, global `ValidationPipe` (whitelist + transform), per-route rate limiting (`@nestjs/throttler`) on login, password-reset, contact, and other sensitive endpoints
- **Email:** `nodemailer`, for: admin password reset, a new-progress alert to the admin, a reviewed-progress notification to the student, a weekly no-activity nudge, an H-2 "you haven't filled riwayat yet" reminder, an H-1 "session starts soon" confirmation once riwayat is filled, and an H-2 missing-quota alert to the admin

## Modules

| Module | Responsibility |
| --- | --- |
| `auth` | Admin login (password + Google), JWT issuance/guards, password change, email password reset |
| `posts` | Blog post CRUD (admin) + public read endpoints |
| `projects` | Project CRUD (admin) + public read endpoints |
| `courses` | Course CRUD (admin) + public read endpoints |
| `course-materials` | Per-meeting course material CRUD, including PDF upload/download |
| `certifications` | Certification CRUD (admin) + public read endpoints |
| `education` | Education history CRUD (admin) + public read endpoints |
| `experience` | Work experience CRUD (admin) + public read endpoints |
| `skills` | Skills CRUD (admin) + public read endpoints |
| `schedule-activities` | Weekly class/bimbingan schedule CRUD (admin) + public read endpoints; also owns the self-booking flow (with a weekly per-student cap) and the cron sweeps for no-show auto-cancel and the two student reminder emails |
| `thesis-students` | Thesis-advisee roster, progress ("riwayat bimbingan") CRUD, per-student stage/percent computation, and the admin dashboard summary; the daily no-activity reminder cron lives here |
| `site-settings` | Public nav menu visibility toggles (`SiteMenuVisibility`) — read by the marketing nav and each guarded page to decide what's reachable |
| `site-users` | Records public "Sign in with Google" logins, for admin visibility |
| `visitors` | Visitor analytics (page views, geo-IP lookups) |
| `uploads` | Generic image upload endpoint (PNG/JPG, size-limited) used by admin content forms |
| `contact` | Public contact form submissions |
| `prisma` | Prisma client provider |

The frontend's admin panel talks to the admin-only endpoints through a BFF proxy (Next.js route handlers) that holds the JWT in an httpOnly cookie — the token itself is never exposed to this API's public endpoints or to client-side JS. This API is only ever reachable from the frontend/loopback, never directly from the internet, which is part of the trust model for a few unauthenticated read endpoints (e.g. serving an uploaded image by its generated filename).

## Data model

`Post` and `Project` share a similar shape (slug, title, summary, content as Markdown, image, `published`/`publishedAt`). `Course` has many `CourseMaterial` entries (one per meeting), each optionally backed by an uploaded PDF and a scheduled release date. `Education`, `Skill`, `Experience`, `Certification`, and `ScheduleActivity` (with per-date `ScheduleException` overrides) cover the rest of the public profile content and the class/bimbingan calendar.

The thesis-supervision side: `ThesisStudent` (roster) has many `ThesisProgress` entries ("riwayat bimbingan" — one per date, with a status and optional dosen notes that drive the student's completion percentage) and `ThesisDocument` links. `ScheduleBooking` records a student's self-booked slot against a `ScheduleActivity` occurrence, tracking `noShowAt` (set by the auto-cancel cron when riwayat isn't filled in time) and one-shot `unfilledReminderSentAt`/`filledReminderSentAt` flags so the two reminder cron sweeps never email a booking twice.

`ContactMessage` stores form submissions, `VisitorVisit` stores anonymized visit analytics, `SiteUser` tracks public Google sign-ins, `SiteMenuVisibility` stores which public nav sections are hidden, and `AdminUser` holds admin login credentials. See `prisma/schema.prisma` for the full schema.

## Getting started

**1. Install dependencies**
```bash
npm install
```

**2. Configure environment**

Copy `.env.example` to `.env` and fill in the values it describes (database URL, frontend origin, JWT secret, admin email, SMTP credentials, optional Google OAuth client ID, optional geo-IP lookup settings). Keep real secrets out of version control.

**3. Run database migrations**
```bash
npx prisma migrate dev
```

**4. Create an admin user**
```bash
npm run seed:admin
```

**5. Run the dev server**
```bash
npm run start:dev
```

API is served at `http://localhost:3000/api`.

## API docs

A Postman collection covering every endpoint (grouped by module, with an auto-populated admin token after one login request) lives in [`postman/`](postman/README.md).

## Uploaded files

Course-material PDFs and content images are written to a persistent, gitignored `uploads/` directory on disk rather than the database — deploys never touch untracked paths, so uploads survive them. Size and file-type limits are enforced server-side (see the `course-materials` and `uploads` modules).

## Scripts

| Script | Description |
| --- | --- |
| `npm run start:dev` | Start in watch mode |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run the compiled build |
| `npm run seed:admin` | Create/reset the admin user |
| `npm run test` / `test:e2e` | Unit / end-to-end tests |
| `npm run lint` | Lint the project |

## Deploy

Runs as a systemd service behind Nginx on a self-hosted VPS (not a serverless/PaaS target) — see [`deploy/README.md`](deploy/README.md) for the full production deployment process. At minimum, set `DATABASE_URL`, `FRONTEND_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `PASSWORD_RESET_URL_BASE`, and the SMTP variables for the target environment; add `GOOGLE_OAUTH_CLIENT_ID` if enabling "Sign in with Google". `FRONTEND_URL` must match the deployed frontend's origin because CORS is locked down to it. Keep all secrets only in the server environment — never commit them or expose them through `NEXT_PUBLIC_*` variables.
