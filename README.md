# WebProfileIFA — Frontend

Personal portfolio website for Ilham Firman Ashari, Informatics lecturer at Institut Teknologi Sumatera (ITERA). Built with Next.js (App Router), with dynamic content served by a companion [NestJS backend](../WebProfileIFA-Backend) via SQLite/Prisma, a Google-authenticated thesis-supervision (bimbingan) portal for his advisees, and a password/Google-authenticated admin panel for managing all of it (content, bimbingan, two document-grounded chatbots, SEO, backups and site settings). Production runs as a Docker container behind the host's Nginx; see [Deploy](#deploy).

## Stack 

- **Framework:** Next.js 16 (App Router, Turbopack). Route interception/redirects run in `src/proxy.ts` — Next 16's renamed `middleware.ts` (same API, new file/export name).
- **Styling:** Tailwind CSS v4, with two independent hand-rolled theme systems (not the `next-themes` package) - the public site (`(public)/public.css`) and the admin panel (`(admin)/admin.css`) each expose their own light/dark/retro/cyberpunk/paper/aurora/synthwave switcher, sharing the theme *names* but not the CSS variables, so each side can be reskinned independently
- **UI primitives:** Radix UI (dialog, dropdown menu, tabs, toast, tooltip, accordion) + shadcn-style components on the public site, a separate TailAdmin-based component set (`src/components/ui`) on the admin side; `framer-motion` for page/section transitions
- **Forms:** `react-hook-form` + `zod`
- **Content:** Blog posts, projects, courses & materials, education, skills, experience, certifications, and the class/bimbingan schedule are all fetched from the NestJS backend
- **Markdown:** blog/project content rendered via `react-markdown` + `remark-gfm`
- **Auth (admin panel):** JWT issued by the backend, stored as an httpOnly cookie, forwarded through Next.js route handlers (BFF pattern) — the token never reaches client-side JS. Password login and "Sign in with Google" are both supported.
- **Auth (public site & bimbingan portal):** "Sign in with Google" for visitors — signs into a `jose`-signed, sliding-expiry session cookie (renewed on every request in `proxy.ts`), used to gate downloadable course materials/LMS enrol key to campus email accounts, and to authenticate thesis advisees into `/dashboard-mahasiswa` (jadwal self-booking, riwayat bimbingan, progress notifications). 
- **File uploads:** course-material PDFs and content images (PNG/JPG) are uploaded through the admin panel and proxied to the backend; images are served back through a public route, PDFs through an account-gated one
- **Languages (ID / EN):** the whole UI — public site, student portal and admin panel — is bilingual. Indonesian source sentences are the dictionary keys (`src/i18n/dictionary/*`, merged into `EN`); English-source screens map back through `ID`. `useT()` (client) / `getT()` (server) translate, `msg()` marks module-level strings, and the choice lives in the `lang` cookie (falls back to `Accept-Language`). CMS content (posts, projects, courses, …) has an admin translation editor. `node scripts/check-i18n.mjs` exits non-zero if a sentence is missing in either direction, or if visible text is left un-wrapped in student/admin screens (run it before committing; it is not wired into `npm run build`).
- **Public navigation:** the desktop bar shows the first four links; every further link (and the built-in "More" items) folds into a **More** dropdown so the bar never collides with the account buttons. The mobile menu lists everything.
- **Site settings:** which public nav sections are shown is admin-controlled (Site Settings → Menu Publik) and enforced server-side — a hidden section's page calls a shared `assertMenuVisible()` guard and 404s if visited directly by URL, not just unlinked from the nav
- **Maintenance mode:** `src/proxy.ts` reads the backend's maintenance setting (cached for 10 s) and rewrites every non-exempt request to the self-contained `/maintenance` screen. The admin panel, admin login and a few utility routes stay reachable, and an admin session can bypass it unless the bypass is turned off. If an end time is set, the backend switches maintenance off by itself when it passes, and an open maintenance screen reloads itself afterwards.
- **Dashboard hero:** the student, admin and perwalian dashboards open with a welcome hero that follows local day/night and the current weather (Open-Meteo, fetched through `/api/dashboard/weather`; the browser location is used only if permitted, otherwise the campus). The dashboards add a drifting-cloud / moon / sun sky behind it (`animatedSky`), which respects `prefers-reduced-motion`.

## Project structure

```
src/app/
  (public)/          # Public-facing site (home, courses, blog, projects, experience, education, skills, calendar, certifications, contact)
    (root)/           # Route pages, sharing the nav/footer shell
    dashboard-mahasiswa/ # Thesis-advisee portal: jadwal self-booking, riwayat bimbingan, progress dashboard
    perwalian-mhs-ifa/ # Student perwalian portal and chatbot
    announcement-web/  # One-time mandatory read-through gate shown before a student's first dashboard visit
    validasi-logbook/, validasi-persetujuan/, validasi-turnitin/ # Public pages a QR code on a generated PDF points to, to verify it
    login-admin-ifa/, verifikasi-login/, undangan-bimbingan/ # Admin login (+ MFA), login verification, booking invitations
    _components/       # Page-local components (not routable)
    _config/            # Site config: routes (with per-item visibility key), page copy, socials
    _lib/, _hooks/       # Page-local utilities and hooks
  (admin)/            # Admin panel: content CRUD, bimbingan (roster, schedule, requests, plagiarism, activity), announcements, media library, security & access, activity logs, the two chatbots, SEO, backup & restore, roles, settings/MFA
  api/                # Route handlers: the admin BFF proxy, public contact form, Google OAuth, uploaded-file serving
```

The `(public)` and `(admin)` route groups keep their own colocated components/config under `_`-prefixed folders so neither section collides with the other.

## Getting started

**1. Install dependencies**
```bash
npm install
```

**2. Configure environment**

Copy `.env.example` to `.env.local` and fill in the values it describes (backend URL, Google OAuth credentials, session secret, allowed material email domains). Keep real secrets in `.env.local` only — it's gitignored and never committed.

**3. Run the backend**

This app expects the [NestJS backend](../WebProfileIFA-Backend) running (default `http://localhost:3000`) for all dynamic content to work.

**4. Run the dev server**
```bash
npm run dev
```

Visit `http://localhost:3001`.

**Docker (optional).** The repository has a `Dockerfile` that builds the Next.js standalone server and runs it as a non-root user; the full frontend + backend stack is defined in the backend repository (`WebProfileIFA-Backend/deploy/docker`). `Dockerfile.standalone` is an older artifact-only build. `NEXT_PUBLIC_SITE_URL` is a build argument and must be the exact public URL — the frontend's origin check compares against it, so a mismatch shows up as HTTP 403 on login.

## Content management

All public content (posts, projects, courses & materials, education, skills, experience, certifications, schedule) is managed through the admin panel rather than local Markdown/MDX files. Static page copy (routes, page metadata, socials) lives in `src/app/(public)/_config/`.

## Admin panel

Grouped sidebar (Akademik / Konten Website / SEO & Situs / Pengguna & Sistem). Highlights:

- **Bimbingan** — advisee roster, schedule, requests, plagiarism checks, activity, logbook and approval-letter PDFs; **Pengumuman** (rich-text composer with live e-mail preview, sends to all or selected advisees by e-mail + dashboard bell); **Laporan** (feedback reports).
- **Chatbot Perwalian** and **Chatbot Penjaminan Mutu** — document-grounded chatbots: manage reference documents (uploads and Google links), settings, chat logs and stats.
- **SEO** — site analysis with a per-page score, "Buat Meta" to fill missing meta descriptions, and default/override metadata.
- **Backup & Restore** — database + uploads backups, download and restore. **Site Settings** — public menu, SEO defaults, general settings and **maintenance mode**.
- **Media Library** (images, student files, Drive links, storage usage), **Taxonomy**, **Comments**, **Roles** (permissions per admin), **Security & Access** (site users, sessions, login attempts, both paginated), **Activity Logs**, and **Settings** (password, e-mail-OTP / passkey / TOTP MFA, active sessions).

Every screen and every popup (`confirm`/`alert`/`prompt`) follows the ID/EN switch in the header; the admin login pages have their own switcher.

## Security

The application was reviewed against the **CWE Top 25** (2025 list). Summary below; the frontend-relevant items are XSS, CSRF, open redirect, upload limits and path handling. Backend-side details are in the backend README.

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

An automated **access-control matrix** (`src/access-control.spec.ts` in the backend) lists every route as public / visitor / admin and fails if a route is added without a guard or a guard is weakened.

### Dependencies

`npm audit` reports **0 vulnerabilities** (full audit, last run 2026-10-21). `package.json` carries an `overrides` entry (`fast-glob` → `tinyglobby`) that removes an unpatched dev-only dependency of `eslint-config-next`; drop it once `eslint-config-next` no longer needs `fast-glob`.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run lint` | Lint the project |
| `npm run biome-write` | Format with Biome |
| `node scripts/check-i18n.mjs` | Verify ID/EN coverage (dictionary entries, un-wrapped text, server messages); exits non-zero on a gap. It is not part of `npm run build`, so run it before committing. |
| `npx tsc --noEmit` | Type-check |

## Deploy

Production runs the frontend and backend as **two Docker containers** behind the host's Nginx on a self-hosted VPS. Releases are shipped from a developer machine with `WebProfileIFA-Backend/deploy/docker/deploy-server.sh`, which builds `linux/amd64` images from the clean, pushed commits of both repositories, uploads them, switches the running tag, health-checks the result and rolls back automatically on failure — see the backend's [`deploy/README.md`](../WebProfileIFA-Backend/deploy/README.md) for the layout, environment files, rollback and the setup of a new server. Any other Next.js-compatible host also works, as long as `API_URL` points at the deployed backend, `NEXT_PUBLIC_SITE_URL` is the public URL, and the Google OAuth redirect URI is updated to match.
