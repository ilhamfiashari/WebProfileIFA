## Pengembangan lokal

Gunakan Node.js 22, sama dengan CI dan deployment. Node 20.16 dapat gagal memuat modul native `argon2` pada macOS.

```sh
nvm use
npm ci
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

Backend lokal berjalan di `http://127.0.0.1:3000/api`; frontend menggunakan `http://localhost:3001`.
Migrasi menerapkan perubahan schema yang sudah ada tanpa mereset database. Pastikan `.env` mengarah ke database lokal.

# WebProfileIFA — Backend

NestJS API backing [Ilham Firman Ashari's portfolio site](../WebProfileIFA-FrontEnd). Serves public content (posts, projects, courses & materials, education, skills, experience, certifications, class schedule), a thesis-supervision (bimbingan) system for the lecturer's own advisees, two document-grounded chatbots (perwalian and quality assurance), and exposes an authenticated admin API for managing all of it — backed by SQLite via Prisma. Production runs as two Docker containers (frontend + backend) behind the host's Nginx; see [Deploy](#deploy).

## Stack

- **Framework:** NestJS 11
- **Database:** SQLite, via Prisma ORM (82 migrations, applied automatically at container start)
- **Auth:** JWT (`@nestjs/jwt` + Passport) for the admin panel, with password login and Google ID token verification for "Sign in with Google". Passwords are hashed with **Argon2id** (19 MiB, 2 passes, 1 lane); accounts still on a legacy bcrypt hash are re-hashed transparently on their next successful login.
- **MFA:** e-mail OTP, passkeys (WebAuthn) and TOTP, with step-up verification for sensitive settings; admin sessions are tracked server-side and can be revoked
- **Scheduled jobs:** `@nestjs/schedule`, all inside the process — every 5 minutes: scheduled post publishing, auto-cancel of no-show bimbingan bookings and the H-2/H-1 student reminder e-mails; daily: automatic backups (02:00), session and activity-log retention purges (03:00), and the no-activity and missing-quota reminders (08:00). Because they run in-process, **run exactly one backend instance**. Times follow the container's `TZ` (UTC by default).
- **File uploads:** `multer`-based endpoints for course-material PDFs, student documents and PNG/JPG content images, all size-limited, extension/MIME/magic-number checked and stored under random names
- **PDF generation:** `pdf-lib` draws student logbooks, Turnitin certificates and approval letters onto the PDF templates committed in `assets/pdf-templates` (no LibreOffice needed at runtime)
- **Chatbots:** LlamaIndex RAG over uploaded PDF / Word / Markdown / spreadsheet files and shared Google Docs/Sheets/Slides links; Gemini embeddings, answers from Gemini or Groq
- **Security:** `helmet`, CORS restricted to the configured frontend origin, global `ValidationPipe` (whitelist + transform), per-route rate limiting (`@nestjs/throttler`) on login, password-reset, contact and other sensitive endpoints, login risk scoring with suspicious-login detection
- **Email:** `nodemailer`, for admin password reset, progress alerts and reviews, reminders, announcements and security notices. Every message is wrapped in one shared card (`src/common/email-layout.ts`: logo, title, body, code box, details panel, button, footer; tables and inline styles only, so it renders the same in Gmail, Outlook and Apple Mail). Change the look there, never inside a single mailer; verification codes go through `renderEmail` (`code` field), like every other student email

## Modules

| Module | Responsibility |
| --- | --- |
| `auth` | Admin login (password + Google), JWT issuance/guards, password change, email password reset |
| `admin-security` | Admin sessions, e-mail-OTP / passkey / TOTP MFA, step-up verification, security events |
| `roles` | Roles and module permissions, admin users, upload rules per role |
| `posts`, `projects`, `courses`, `certifications`, `education`, `experience`, `skills` | Public content CRUD (admin) + public read endpoints |
| `categories`, `tags`, `comments` | Blog taxonomy, tag/category management, comments and likes |
| `course-materials` | Per-meeting course material CRUD, including PDF upload/download |
| `schedule-activities` | Weekly class/bimbingan schedule CRUD (admin) + public read endpoints; owns the self-booking flow (weekly per-student cap) and the cron sweeps for no-show auto-cancel and the two student reminder e-mails |
| `thesis-students` | Thesis-advisee roster, progress ("riwayat bimbingan"), per-student stage/percent computation, admin dashboard summary, logbook and approval-letter PDFs; the daily no-activity reminder cron lives here |
| `plagiarism-checks`, `feedback-reports` | Student plagiarism-check submissions (BAP PDF, Turnitin certificate PDF) and suggestion/bug reports |
| `perwalian` | Academic-advising (perwalian) requests from students, approval flow |
| `perwalian-chatbot` | Document-grounded advising chatbot: reference documents, settings, chat logs and stats |
| `quality-chatbot` | Quality-assurance chatbot: document indexing (PDF/Word/Markdown/xlsx/Google Docs-Sheets-Slides links), chat, settings, logs and stats |
| `user-account` | Student/visitor sessions, MFA, passkeys and data export; requires the signed service token (`INTERNAL_API_SECRET`) |
| `announcements` | Announcements to all or selected advisees: recipients, e-mail delivery with retry, urgent override of opt-out |
| `translations` | English/Indonesian translations of CMS content (`ContentTranslation`) |
| `activity-log` | Global interceptor that records admin actions and logins; export and retention purge |
| `media` | Media library metadata over uploaded images, student files and Drive links; usage tracking, storage limit (`MEDIA_STORAGE_LIMIT_MB`) |
| `site-settings` | Public menu visibility, SEO defaults and per-page overrides, general settings, comments on/off, featured courses, code theme, and **maintenance mode** (see below) |
| `seo` | Site analysis: per-post/project score (meta description, SEO title, tags/category, image), broken internal links, images without alt text |
| `backup` | Database + uploads backups (SQLite `VACUUM INTO` and `tar`), retention settings, download, and restore (a restore makes the process restart itself) |
| `site-users` | Records public "Sign in with Google" logins, for admin visibility |
| `visitors` | Visitor analytics (page views, geo-IP lookups) |
| `uploads` | Generic image upload endpoint (PNG/JPG, size-limited) used by admin content forms |
| `contact` | Public contact form submissions |
| `prisma` | Prisma client provider |

**Maintenance mode.** `GET site-settings/maintenance` is public (the frontend's `proxy.ts` reads it, cached for 10 s, and serves the maintenance screen while it is on; an admin session bypasses it unless `adminBypass` is turned off). The optional `endAt` is more than a label: once it passes, the next read switches `enabled` off and persists that, so the stored toggle always matches what is enforced. Enabling maintenance with an `endAt` already in the past is rejected.

The frontend's admin panel talks to the admin-only endpoints through a BFF proxy (Next.js route handlers) that holds the JWT in an httpOnly cookie — the token itself is never exposed to this API's public endpoints or to client-side JS. This API is only ever reachable from the frontend/loopback (in Docker: only on the internal compose network, never published), never directly from the internet, which is part of the trust model for a few unauthenticated read endpoints (e.g. serving an uploaded image by its generated filename).

## Data model

`Post` and `Project` share a similar shape (slug, title, summary, content as Markdown, image, `published`/`publishedAt`, SEO title and meta description). `Course` has many `CourseMaterial` entries (one per meeting), each optionally backed by an uploaded PDF and a scheduled release date. `Education`, `Skill`, `Experience`, `Certification`, and `ScheduleActivity` (with per-date `ScheduleException` overrides) cover the rest of the public profile content and the class/bimbingan calendar.

The thesis-supervision side: `ThesisStudent` (roster) has many `ThesisProgress` entries ("riwayat bimbingan" — one per date, with a status and optional dosen notes that drive the student's completion percentage) and `ThesisDocument` links, plus logbooks and approval letters. `ScheduleBooking` records a student's self-booked slot against a `ScheduleActivity` occurrence, tracking `noShowAt` (set by the auto-cancel cron when riwayat isn't filled in time) and one-shot `unfilledReminderSentAt`/`filledReminderSentAt` flags so the two reminder cron sweeps never email a booking twice.

`ContactMessage` stores form submissions, `VisitorVisit` stores anonymized visit analytics, `SiteUser` tracks public Google sign-ins, `SiteMenuVisibility` and `SiteSetting` store site configuration, and `AdminUser` holds admin login credentials. See `prisma/schema.prisma` for the full schema.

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

### Or run it in Docker

[`deploy/docker/`](deploy/docker) has a compose stack (frontend + backend, optional Nginx) that runs the same images production uses:

```bash
cd deploy/docker
cp backend.env.example backend.env && cp frontend.env.example frontend.env   # fill in
docker compose up -d --build
docker compose exec backend node dist/scripts/seed-admin.js                  # first admin
```

Notes: `SITE_URL` must be the exact URL you open in the browser (it is baked into the frontend and drives its origin check — a mismatch shows up as HTTP 403 on login); leave `SMTP_HOST` empty to send no e-mail; if `npm run dev` already uses port 3001, set `FRONTEND_PORT=3011`. The database, uploads and backups live in named volumes.

## Languages

Server-built e-mails and notifications follow the recipient's language (`ThesisStudent.locale`, taken from the UI language they last used); the admin's own e-mails use the default. Announcement bodies use a tiny, escaped Markdown subset (`**bold**`, `*italic*`, `[text](https://…)`, `- ` and `1. ` lists) — see `thesis-students/student-email.ts`.

## Security

Reviewed against the **CWE Top 25** (2025 list):

| # | CWE | Status | Where / notes |
| --- | --- | --- | --- |
| 1 | CWE-79 XSS | Covered | Markdown rendered with `react-markdown` + `skipHtml` and a link allow-list (`safeHref`); the editor is configured with `html: false`; announcement/e-mail rich text is HTML-escaped first and only `**bold**`, `*italic*`, `http(s)` links and lists are re-introduced; no `dangerouslySetInnerHTML`. CSP is set, but still allows `'unsafe-inline'` scripts (Next.js inline runtime). |
| 2 | CWE-89 SQL injection | Covered | Prisma only. The single raw statement is `VACUUM INTO ?` in the backup module: fixed SQL, the target path is a bound parameter built from a generated backup id. |
| 3 | CWE-352 CSRF | Covered | `SameSite=Lax` httpOnly cookies **and** an Origin / `Sec-Fetch-Site` check (`isTrustedMutation`) on every cookie-authenticated state change; OAuth `state` is signed and bound to a nonce cookie. |
| 4 | CWE-862 Missing authorization | Covered | Every admin route is behind `JwtAuthGuard` (JWT + live `AdminSession` + `tokenVersion` check). Visitor routes require the signed service token (see below). |
| 5 | CWE-787 Out-of-bounds write | N/A | Managed runtime (Node.js/TypeScript); no native code of our own. |
| 6 | CWE-22 Path traversal | Covered | Storage paths are built from database ids or UUIDs, never from user input; image names must match `^[a-z0-9-]+\.(png\|jpe?g)$`; backup ids are validated before they touch a path; BFF path parameters are `encodeURIComponent`-ed. |
| 7 | CWE-416 Use after free | N/A | Managed runtime. |
| 8 | CWE-125 Out-of-bounds read | N/A | Managed runtime. |
| 9 | CWE-78 OS command injection | Covered | Exactly two `execFile` call sites, both without a shell and with a fixed binary and argument list: `tar` for backup/restore (paths derived from the backup id) and, only when a deployment points a template env var at its own `.docx`, LibreOffice for template conversion (path from server configuration, never from a request). No `exec`/`spawn`. |
| 10 | CWE-94 Code injection | Covered | No `eval`, `new Function` or dynamic `require` on input. |
| 11 | CWE-120 Classic buffer overflow | N/A | Managed runtime. |
| 12 | CWE-434 Unrestricted upload | Covered | Extension allow-list, MIME allow-list **and** magic-number check (`assertMatchingSignature`, `src/common/upload-safety.ts`), per-route size limits (also enforced on `Content-Length` in the frontend before buffering), random server-side file names, served with `nosniff`. |
| 13 | CWE-476 NULL pointer dereference | Covered | TypeScript strict-null checks; inline bodies replaced by DTOs. |
| 14 | CWE-121 Stack overflow | N/A | Managed runtime. |
| 15 | CWE-502 Deserialization | Covered | Only `JSON.parse` of our own data; no YAML/pickle-style deserialization of user input. |
| 16 | CWE-122 Heap overflow | N/A | Managed runtime. |
| 17 | CWE-863 Incorrect authorization | Covered | Student data is always looked up by the identity in the signed service token (the backend overwrites any client-supplied e-mail); admin session revocation is checked on every request. |
| 18 | CWE-20 Input validation | Covered | Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) with DTOs; uploaded `.xlsx` files are size-limited. Redirect targets are validated (finding B, fixed). |
| 19 | CWE-284 Improper access control | Covered | The backend is never published: it listens on loopback (systemd) or only on the internal compose network (Docker), and Nginx only proxies the Next.js server; hidden menu sections 404 server-side. Containers run as a non-root user with a read-only root filesystem, no Linux capabilities and `no-new-privileges`. |
| 20 | CWE-200 Information exposure | Covered | Public course lists use an explicit `select` (access codes never returned); login failures are generic and constant-time for unknown users; secrets never logged. |
| 21 | CWE-306 Missing authentication | Covered | No admin route is unauthenticated; MFA (e-mail OTP / passkey / TOTP) is available and step-up is required for sensitive settings. |
| 22 | CWE-918 SSRF | Covered | Server-side fetches to non-fixed hosts are limited to the geo-IP lookup (host from configuration, only the URL-encoded client IP varies) and the chatbots' Google Docs/Sheets/Slides link import, which only accepts `docs.google.com` document links, extracts the id and then fetches a fixed export URL built from that id. |
| 23 | CWE-77 Command injection | Covered | See CWE-78. |
| 24 | CWE-639 IDOR | Covered | See CWE-863. |
| 25 | CWE-770 Resource allocation without limits | Covered | Global throttle (60/min) plus stricter per-route limits (login, reset, contact, MFA, announcements, uploads, access-code guesses); Nginx adds its own per-IP limits on login/reset/contact; body/file size limits; row cap on `.xlsx` imports. |

### Findings from the last review (all fixed)

- **A — student `me/*` endpoints trusted an `email` parameter (CWE-306/639/862).** All visitor endpoints (`thesis-students/me*`, self-booking, plagiarism, feedback, perwalian, comments, likes, material access, `site-users/logout`) now require the signed 30-second service token (`@StudentSelfService()`), and a `ServiceIdentityInterceptor` overwrites every `email` / `viewerEmail` / `authorEmail` in the query and body with the token's subject — so a caller cannot ask for someone else's data by editing the email, and holding only network access to the port is no longer enough. The frontend sends the token through `serviceFetch()`.
- **B — open redirect through control characters (CWE-601).** `sanitizeRedirectPath` now rejects control/whitespace characters and re-parses the value to confirm it stays on our own origin; `announcement-web?next=` uses it as well.
- **C — unvalidated inline body (CWE-20/476).** `verify-access-code` has a DTO; the access code is compared in constant time and the route is limited to 10 tries/min.
- **D — resource limits (CWE-770).** `.xlsx` imports are capped at 5 000 data rows, the JWT strategy pins `HS256`, and backend path parameters built by the frontend are URL-encoded.

An automated **access-control matrix** (`src/access-control.spec.ts`) lists every route as public / visitor / admin and fails if a route is added without a guard or a guard is weakened.

### Dependencies

`npm audit` reports **0 vulnerabilities** in both repositories (full audit, including dev dependencies, last run 2026-10-21). Where an upstream package pins a vulnerable transitive version, `package.json` carries an `overrides` entry (`tar`, `csv-parse`, `argparse` and a few more) — re-run `npm audit` after upgrading `@llamaindex/*` or `jest`, and drop an override once its parent no longer needs it. Run `npm audit` before each deploy.

## API docs

A Postman collection (grouped by module, with an auto-populated admin token after one login request) lives in [`postman/`](postman/README.md). It covers part of the API — see that README for which modules are not in it yet.

## Uploaded files and backups

Course-material PDFs, student files and content images are written to a persistent, gitignored `uploads/` directory on disk rather than the database; the Backup & Restore feature writes to `backups/` the same way. Deploys never touch these paths: with systemd they sit outside what `git pull` changes, and in Docker they are the named volumes `uploads` and `backups` (the database is on the `db` volume). Size and file-type limits are enforced server-side (see the `course-materials` and `uploads` modules).

## Scripts

| Script | Description |
| --- | --- |
| `npm run start:dev` | Start in watch mode |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run the compiled build |
| `npm run seed:admin` | Create the admin user (prints a generated password once; `ADMIN_PASSWORD` overrides it) |
| `npm run reset:admin-mfa` | Remove MFA from the admin account (lock-out recovery) |
| `npm run seed:content` | Seed sample public content |
| `npm run backfill:thesis-document-links` | One-off data backfill linking thesis documents to progress entries |
| `npm run render:pdf-templates` | Re-render `assets/pdf-templates` from the Word templates (needs LibreOffice) |
| `npm run test` / `test:cov` / `test:e2e` | Unit / coverage / end-to-end tests |
| `npm run lint` / `npm run format` | Lint / format the project |

In the container the scripts run compiled, e.g. `docker compose exec backend node dist/scripts/seed-admin.js`.

## Deploy

Production runs as **two Docker containers** (frontend + backend) behind the host's Nginx (TLS, HTTP/2, rate limits) on a self-hosted VPS — not a serverless/PaaS target. Images are built off the server for `linux/amd64` and shipped with:

```bash
cd deploy/docker
./deploy-server.sh            # builds, uploads, switches the tag, health-checks, rolls back on failure
```

It only deploys clean, pushed commits (the image tag is the two commit hashes), snapshots the database first, and rolls back automatically if the new containers are not healthy. See [`deploy/README.md`](deploy/README.md) for the layout, the environment files, rollback and the legacy systemd flow. At minimum the target environment needs `JWT_SECRET`, `INTERNAL_API_SECRET`, `ADMIN_EMAIL`, `PASSWORD_RESET_URL_BASE`, `PUBLIC_APP_URL` and the SMTP variables; add `GOOGLE_OAUTH_CLIENT_ID` for "Sign in with Google". `FRONTEND_URL` must match the deployed frontend's origin because CORS is locked down to it. Keep all secrets only in the server environment — never commit them or expose them through `NEXT_PUBLIC_*` variables.
