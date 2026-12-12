# WebProfileIFA — Backend

NestJS 11 REST API backing [Ilham Firman Ashari's portfolio site](../WebProfileIFA-FrontEnd). Serves public portfolio and blog content (including interactive lab articles), courses & gated materials, class/bimbingan schedules, a thesis-supervision (bimbingan) management system, two LlamaIndex RAG chatbots (academic advising and quality assurance), and an authenticated admin API backed by SQLite via Prisma ORM. Production runs as two hardened Docker containers behind host Nginx; see [Deploy](#deploy).

## Local Development

Use **Node.js 22** (enforced by `scripts/check-node.cjs` on `prestart*`, matching CI and Docker images). Older Node 20 builds may fail loading native `argon2` on macOS.

```bash
nvm use
npm ci
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

- Local backend runs at `http://127.0.0.1:3000/api` (frontend dev server runs at `http://localhost:3001`).
- `prisma migrate deploy` applies pending migrations cleanly without resetting existing data.

## Stack

- **Framework:** NestJS 11 (`@nestjs/common`, `core`, `jwt`, `passport`, `schedule`, `throttler`) + TypeScript.
- **Database:** SQLite via Prisma ORM (`@prisma/client` 6.x) with **116 migrations** applied automatically on container startup.
- **Auth & Password Hashing:** JWT (`HS256`) with server-tracked `AdminSession` and `tokenVersion` revocation checks, Google ID token verification for Google sign-in, and **Argon2id** hashing (legacy bcrypt hashes are transparently upgraded on login).
- **MFA & Security Alerts:** Email OTP, WebAuthn Passkeys (`@simplewebauthn/server`), TOTP authenticator apps, one-time recovery codes, step-up verification for sensitive operations, login risk scoring, and automated suspicious-login alerts (`security-alerts`).
- **Scheduled Jobs (`@nestjs/schedule`):** Single-instance in-process cron tasks:
  - Every 5 minutes: scheduled post publishing, automatic cancellation of no-show bimbingan bookings, and H-2 / H-1 booking reminder emails.
  - Daily: automatic backups (`02:00`), session/activity-log retention purges (`03:00`), and no-activity / missing-quota student reminders (`08:00`).
- **File Uploads & PDF Generation:** `multer` endpoints with extension, MIME, and magic-byte validation (`upload-safety.ts`), random server filenames, per-role quota enforcement, and `pdf-lib` + `fontkit` PDF generation for student logbooks, approval letters, and Turnitin/BAP certificates using templates in `assets/pdf-templates`.
- **AI / RAG Chatbots:** `llamaindex` with `@llamaindex/google`, `@llamaindex/groq`, and `@llamaindex/readers` supporting PDF, Word, Markdown, spreadsheets, and shared Google Docs/Sheets/Slides imports.
- **Email:** `nodemailer` using the unified inline-styled responsive card template (`src/common/email-layout.ts`) for OTP codes, password resets, progress alerts, reminders, announcements, and security notices.
- **Security Hardening:** `helmet`, strict CORS tied to `FRONTEND_URL`, global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), per-route `@nestjs/throttler` limits, signed internal service tokens (`INTERNAL_API_SECRET`) with `ServiceIdentityInterceptor`, and automated `access-control.spec.ts` guard verification across every controller route.

## Modules

| Module | Responsibility |
| --- | --- |
| `auth` | Admin password + Google login, JWT issuance/guards, password change, email password reset |
| `admin-security` | Admin sessions, email-OTP / passkey / TOTP MFA, recovery codes, step-up checks, login attempts |
| `security-alerts` | Risk evaluation and suspicious-login notification delivery |
| `roles` | Role definitions, module permission matrix, admin user assignment, per-role upload rules |
| `posts`, `projects`, `courses`, `certifications`, `education`, `experience`, `skills` | Public content CRUD (admin) + public read endpoints |
| `categories`, `tags`, `comments` | Blog taxonomy, comments, likes, bookmarks, and newsletter subscriptions |
| `course-materials` | Per-meeting course material CRUD, PDF upload/download, access-code verification |
| `schedule-activities` | Weekly class/bimbingan schedule CRUD, student self-booking with weekly caps, no-show auto-cancel & reminder crons |
| `thesis-students` | Thesis-advisee roster, riwayat bimbingan, completion stage calculation, QR-verified logbook & approval-letter PDFs |
| `plagiarism-checks`, `feedback-reports` | Plagiarism-check submissions (BAP / Turnitin PDFs) and suggestion/bug reports |
| `perwalian` | Student academic-advising (perwalian) requests, constraints/kendala, and approval workflow |
| `perwalian-chatbot`, `quality-chatbot` | Document-grounded RAG chatbots: document indexing, settings, chat endpoints, logs, and analytics |
| `user-account` | Student/visitor sessions, MFA, passkeys, and data export protected by signed service tokens |
| `announcements` | Announcements to all or selected advisees with delivery retry and urgent opt-out override |
| `translations` | ID/EN CMS translations (`ContentTranslation`) |
| `activity-log` | Global interceptor recording admin actions, CSV export, and retention cleanup |
| `media` | Media library metadata over uploaded images, student docs, Drive links, and storage usage (`MEDIA_STORAGE_LIMIT_MB`) |
| `site-settings` | Public menu visibility, SEO defaults/overrides, code theme, About 3D opening scene, featured courses, maintenance mode |
| `seo` | Automated SEO scoring, missing meta detection, broken internal link checks, image alt-text checks |
| `backup` | Full database (`VACUUM INTO`) + uploads (`tar`) backups, download, retention cleanup, and restore |
| `site-users` | Tracks visitor/student Google sign-ins and account status |
| `visitors` | Privacy-preserving page-view analytics and geo-IP lookup |
| `uploads`, `contact`, `prisma` | Validated PNG/JPG uploads, public contact submissions, and Prisma client lifecycle |

## Getting Started

**1. Install dependencies**
```bash
npm install
```

**2. Configure environment**

Copy `.env.example` to `.env` and configure `DATABASE_URL`, `FRONTEND_URL`, `JWT_SECRET`, `INTERNAL_API_SECRET` (≥32 chars), `ADMIN_EMAIL`, `PASSWORD_RESET_URL_BASE`, `PUBLIC_APP_URL`, `SMTP_*`, `GOOGLE_OAUTH_CLIENT_ID`, and optional AI/geo-IP settings. When running local tests that source `.env`, point `SMTP_*` to a local test sink so real recipients are not emailed.

**3. Run migrations and seed initial admin**
```bash
npx prisma migrate deploy
npm run seed:admin
```

**4. Start development server**
```bash
npm run start:dev
```

API listens on `http://localhost:3000/api`.

### Docker Compose Stack

[`deploy/docker/`](deploy/docker) runs the full stack (frontend + backend + optional Nginx) matching production:

```bash
cd deploy/docker
cp backend.env.example backend.env && cp frontend.env.example frontend.env
docker compose up -d --build
docker compose exec backend node dist/scripts/seed-admin.js
```

Note: Database, uploads, and backups persist in named Docker volumes (`db`, `uploads`, `backups`). Always run a **single backend instance** so in-process cron jobs and SQLite locks do not collide.

## Security & CI/CD

- **CWE Top 25 & Guard Matrix:** `src/access-control.spec.ts` asserts that every controller route carries an explicit public, visitor service-token, or admin JWT guard. Upload safety enforces extensions, MIME types, and magic bytes (`src/common/upload-safety.ts`). Path parameters and backup IDs are strictly validated; HTML sanitization uses linear $O(n)$ parsing (`stripHtmlTags`).
- **Nginx & Container Hardening:** Backend is never exposed publicly (compose internal network only); Nginx configuration (`deploy/nginx/`) serves branded HTTP error pages and applies per-IP rate limits; containers run non-root with read-only root filesystem, dropped Linux capabilities, and `no-new-privileges`.
- **Automated Workflows (`.github/workflows/`):** `ci.yml`, `codeql.yml`, `dast.yml`, `fuzz.yml`, `dns-integrity.yml`, `image-scan.yml`, `security.yml`, `deploy.yml`, and `auto-security-maintenance.yml` (Dependabot auto-merge + weekly `npm audit fix`).
- **Dependencies:** `npm audit` reports **0 vulnerabilities**. `package.json` maintains targeted `overrides` (e.g., `glob`, `minimatch`, `unzipper`, `tar`, `multer`, `js-yaml`, `openai`) to remediate transitive advisories until upstream `@llamaindex/*` or `jest` trees bump them.

## API Docs

A Postman collection grouped by module (with automatic admin token capture on login) lives in [`postman/`](postman/README.md).

## Scripts

| Script | Description |
| --- | --- |
| `npm run start:dev` | Start NestJS in watch mode (verifies Node >= 22) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start:prod` | Run compiled build (`node dist/src/main`) |
| `npm run seed:admin` | Create initial admin account (`ADMIN_PASSWORD` optional) |
| `npm run reset:admin-mfa` | Clear admin MFA settings for lock-out recovery |
| `npm run seed:content` | Seed sample portfolio/blog/lab content |
| `npm run seed:bimbingan` | Seed sample thesis-supervision data |
| `npm run backfill:thesis-document-links` | Backfill links between thesis documents and progress entries |
| `npm run render:pdf-templates` | Re-render `assets/pdf-templates` from Word templates (LibreOffice) |
| `npm run test` / `test:cov` / `test:e2e` / `test:fuzz` | Unit, coverage, e2e, and fuzz (`fast-check`) test suites |
| `npm run lint` / `format` | ESLint / Prettier |

In Docker, execute compiled scripts directly:
`docker compose exec backend node dist/scripts/seed-admin.js`

## Deploy

Production runs as **two Docker containers** behind host Nginx on a self-hosted VPS (AlmaLinux x86_64, SELinux enforcing). Releases are built off-server for `linux/amd64` and shipped via:

```bash
cd deploy/docker
./deploy-server.sh
```

The script verifies clean, pushed `origin/main` commits in both repos, captures a consistent SQLite snapshot (`VACUUM INTO`), updates image tags, runs Prisma migrations cleanly inside the container, smoke-tests health endpoints, and automatically rolls back on any failure. See [`deploy/README.md`](deploy/README.md) for environment layout, manual operations, and rollback procedures.
