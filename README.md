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
| `admin-security` | Admin sessions, e-mail-OTP / passkey MFA, step-up verification, security events |
| `user-account` | Student/visitor sessions, MFA, passkeys and data export; requires the signed service token (`INTERNAL_API_SECRET`) |
| `announcements` | Announcements to all or selected advisees: recipients, e-mail delivery with retry, urgent override of opt-out |
| `translations` | English/Indonesian translations of CMS content (`ContentTranslation`) |
| `activity-log` | Global interceptor that records admin actions and logins; export and retention purge |
| `media` | Media library metadata over uploaded images, student files and Drive links; usage tracking, storage limit (`MEDIA_STORAGE_LIMIT_MB`) |
| `perwalian` | Academic-advising (perwalian) requests from students, approval flow |
| `plagiarism-checks`, `feedback-reports` | Student plagiarism-check submissions (BAP PDF) and suggestion/bug reports |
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

Other variables worth knowing: `INTERNAL_API_SECRET` (≥32 chars, shared with the frontend, signs the 60-second service tokens), `MEDIA_STORAGE_LIMIT_MB` (default 5120). **When running a local test stack that sources `.env`, override `SMTP_*` to a local sink** — otherwise real e-mails are sent to whatever addresses are in the database.

**5. Run the dev server**
```bash
npm run start:dev
```

API is served at `http://localhost:3000/api`.

## Languages

Server-built e-mails and notifications follow the recipient's language (`ThesisStudent.locale`, taken from the UI language they last used); the admin's own e-mails use the default. Announcement bodies use a tiny, escaped Markdown subset (`**bold**`, `*italic*`, `[text](https://…)`, `- ` and `1. ` lists) — see `thesis-students/student-email.ts`.

## Security

Reviewed against the **CWE Top 25** (2025 list):

| # | CWE | Status | Where / notes |
| --- | --- | --- | --- |
| 1 | CWE-79 XSS | Covered | Markdown rendered with `react-markdown` + `skipHtml` and a link allow-list (`safeHref`); the editor is configured with `html: false`; announcement/e-mail rich text is HTML-escaped first and only `**bold**`, `*italic*`, `http(s)` links and lists are re-introduced; no `dangerouslySetInnerHTML`. CSP is set, but still allows `'unsafe-inline'` scripts (Next.js inline runtime). |
| 2 | CWE-89 SQL injection | Covered | Prisma only; no `$queryRaw`/`$executeRaw` anywhere. |
| 3 | CWE-352 CSRF | Covered | `SameSite=Lax` httpOnly cookies **and** an Origin / `Sec-Fetch-Site` check (`isTrustedMutation`) on every cookie-authenticated state change; OAuth `state` is signed and bound to a nonce cookie. |
| 4 | CWE-862 Missing authorization | Covered / see finding A | Every admin route is behind `JwtAuthGuard` (JWT + live `AdminSession` + `tokenVersion` check). Student `me/*` routes: see finding A. |
| 5 | CWE-787 Out-of-bounds write | N/A | Managed runtime (Node.js/TypeScript); no native code of our own. |
| 6 | CWE-22 Path traversal | Covered | Storage paths are built from database ids or UUIDs, never from user input; image names must match `^[a-z0-9-]+\.(png\|jpe?g)$`; BFF path parameters are `encodeURIComponent`-ed. |
| 7 | CWE-416 Use after free | N/A | Managed runtime. |
| 8 | CWE-125 Out-of-bounds read | N/A | Managed runtime. |
| 9 | CWE-78 OS command injection | Covered | No `child_process`, `exec` or `spawn` in either repo. |
| 10 | CWE-94 Code injection | Covered | No `eval`, `new Function` or dynamic `require` on input. |
| 11 | CWE-120 Classic buffer overflow | N/A | Managed runtime. |
| 12 | CWE-434 Unrestricted upload | Covered | Extension allow-list, MIME allow-list **and** magic-number check (`assertMatchingSignature`), per-route size limits (also enforced on `Content-Length` in the frontend before buffering), random server-side file names, served with `nosniff`. |
| 13 | CWE-476 NULL pointer dereference | Partly | TypeScript strict-null checks; a few unvalidated inline `@Body()`/`@Query()` values can still throw and return a 500 (finding C). |
| 14 | CWE-121 Stack overflow | N/A | Managed runtime. |
| 15 | CWE-502 Deserialization | Covered | Only `JSON.parse` of our own data; no YAML/pickle-style deserialization of user input. |
| 16 | CWE-122 Heap overflow | N/A | Managed runtime. |
| 17 | CWE-863 Incorrect authorization | Covered | Student data is always looked up by the e-mail from the verified session, never by an id the client supplies; admin session revocation is checked on every request. |
| 18 | CWE-20 Input validation | Covered / see finding C | Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) with DTOs; uploaded `.xlsx` files are size-limited. Open-redirect sanitising has gaps: finding B. |
| 19 | CWE-284 Improper access control | Covered | Backend bound to `127.0.0.1`, Nginx only proxies the Next.js server; hidden menu sections 404 server-side. |
| 20 | CWE-200 Information exposure | Covered | Public course lists use an explicit `select` (access codes never returned); login failures are generic and constant-time for unknown users; secrets never logged. |
| 21 | CWE-306 Missing authentication | Covered / see finding A | No admin route is unauthenticated; MFA (e-mail OTP / passkey) is available and step-up is required for sensitive settings. |
| 22 | CWE-918 SSRF | Covered | The only server-side fetch to a non-fixed host is the geo-IP lookup, whose host comes from configuration and whose only variable part is the URL-encoded client IP. |
| 23 | CWE-77 Command injection | Covered | See CWE-78. |
| 24 | CWE-639 IDOR | Covered | See CWE-863. |
| 25 | CWE-770 Resource allocation without limits | Partly | Global throttle (60/min) plus stricter per-route limits on login, reset, contact, MFA, announcements and uploads; body and file size limits. Gaps: finding D. |

### Open findings from the last review

Not fixed yet — listed so they are tracked rather than forgotten.

- **A — student `me/*` endpoints trust an `email` parameter (CWE-306/639/862, defence in depth).** The older student routes in `thesis-students`, `schedule-activities`, `plagiarism-checks`, `feedback-reports` and `perwalian` are not behind a guard; they rely on the backend being reachable only from loopback (true in the documented deployment). The newer account-security routes already require the signed 60-second service token (`UserServiceGuard`); moving the rest onto it would remove the reliance on network placement. *Severity: medium-low here, high if the backend port were ever exposed.*
- **B — open redirect via control characters (CWE-601, related to CWE-20).** `sanitizeRedirectPath` rejects `//` and `\`, but `redirect_to=/%09/evil.example` decodes to `/<TAB>/evil.example`, which the URL parser turns into `https://evil.example/` after Google sign-in. `announcement-web?next=//evil.example` (only `startsWith("/")`) has the same problem. *Severity: medium (phishing aid).*
- **C — unvalidated inline bodies/queries (CWE-20/476).** e.g. `POST /course-materials/:id/verify-access-code` types its body inline instead of using a DTO, so a non-string `code` reaches `.trim()` and returns a 500. The access code is also stored in plain text and compared with `!==`. *Severity: low.*
- **D — brute-force / resource limits (CWE-770).** The material access code has no dedicated throttle or lockout beyond the global limit; `.xlsx` imports are size-limited but not row-limited (admin only); the JWT strategy does not pin `algorithms: ['HS256']`. *Severity: low.*

Run `npm audit --omit=dev` before each deploy (last run: 0 vulnerabilities in both repositories).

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
