# WebProfileIFA — Frontend

Personal portfolio website for Ilham Firman Ashari, Informatics lecturer at Institut Teknologi Sumatera (ITERA). Built with Next.js (App Router), with dynamic content served by a companion [NestJS backend](../WebProfileIFA-Backend) via SQLite/Prisma, a Google-authenticated thesis-supervision (bimbingan) portal for his advisees, and a password/Google-authenticated admin panel for managing all of it.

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
- **Languages (ID / EN):** the whole UI — public site, student portal and admin panel — is bilingual. Indonesian source sentences are the dictionary keys (`src/i18n/dictionary/*`, merged into `EN`); English-source screens map back through `ID`. `useT()` (client) / `getT()` (server) translate, `msg()` marks module-level strings, and the choice lives in the `lang` cookie (falls back to `Accept-Language`). CMS content (posts, projects, courses, …) has an admin translation editor. `node scripts/check-i18n.mjs` fails the build if a sentence is missing in either direction, or if visible text is left un-wrapped in student/admin screens.
- **Public navigation:** the desktop bar shows the first four links; every further link (and the built-in "More" items) folds into a **More** dropdown so the bar never collides with the account buttons. The mobile menu lists everything.
- **Site settings:** which public nav sections are shown is admin-controlled (Site Settings → Menu Publik) and enforced server-side — a hidden section's page calls a shared `assertMenuVisible()` guard and 404s if visited directly by URL, not just unlinked from the nav

## Project structure

```
src/app/
  (public)/          # Public-facing site (home, courses, blog, projects, experience, education, skills, calendar, certifications, contact)
    (root)/           # Route pages, sharing the nav/footer shell
    dashboard-mahasiswa/ # Thesis-advisee portal: jadwal self-booking, riwayat bimbingan, progress dashboard
    announcement-web/  # One-time mandatory read-through gate shown before a student's first dashboard visit
    _components/       # Page-local components (not routable)
    _config/            # Site config: routes (with per-item visibility key), page copy, socials
    _lib/, _hooks/       # Page-local utilities and hooks
  (admin)/            # Admin panel: content CRUD, bimbingan (roster, schedule, requests, plagiarism, activity), announcements, media library, security & access, activity logs, perwalian chatbot (placeholder), settings/MFA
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

## Content management

All public content (posts, projects, courses & materials, education, skills, experience, certifications, schedule) is managed through the admin panel rather than local Markdown/MDX files. Static page copy (routes, page metadata, socials) lives in `src/app/(public)/_config/`.

## Admin panel

Grouped sidebar (Akademik / Konten Website / SEO & Situs / Pengguna & Sistem). Highlights: **Pengumuman** (rich-text composer with live e-mail preview, sends to all or selected advisees by e-mail + dashboard bell), **Media Library** (images, student files, Drive links, storage usage), **Security & Access** (site users, sessions, login attempts), **Activity Logs**, **Settings** (password, e-mail-OTP / passkey MFA, active sessions), and a **Chatbot Perwalian** page that is laid out but disabled until the chatbot exists. Every screen and every popup (`confirm`/`alert`/`prompt`) follows the ID/EN switch in the header; the admin login pages have their own switcher.

## Security

The application was reviewed against the **CWE Top 25** (2025 list). Summary below; the frontend-relevant items are XSS, CSRF, open redirect, upload limits and path handling. Backend-side details are in the backend README.

| # | CWE | Status | Where / notes |
| --- | --- | --- | --- |
| 1 | CWE-79 XSS | Covered | Markdown rendered with `react-markdown` + `skipHtml` and a link allow-list (`safeHref`); the editor is configured with `html: false`; announcement/e-mail rich text is HTML-escaped first and only `**bold**`, `*italic*`, `http(s)` links and lists are re-introduced; no `dangerouslySetInnerHTML`. CSP is set, but still allows `'unsafe-inline'` scripts (Next.js inline runtime). |
| 2 | CWE-89 SQL injection | Covered | Prisma only; no `$queryRaw`/`$executeRaw` anywhere. |
| 3 | CWE-352 CSRF | Covered | `SameSite=Lax` httpOnly cookies **and** an Origin / `Sec-Fetch-Site` check (`isTrustedMutation`) on every cookie-authenticated state change; OAuth `state` is signed and bound to a nonce cookie. |
| 4 | CWE-862 Missing authorization | Covered / see backend finding A | Every admin route is behind `JwtAuthGuard` (JWT + live `AdminSession` + `tokenVersion` check). Student `me/*` routes: see finding A. |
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

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run lint` | Lint the project |
| `node scripts/check-i18n.mjs` | Verify ID/EN coverage (dictionary entries, un-wrapped text, server messages) |
| `npx tsc --noEmit` | Type-check |

## Deploy

Runs as a systemd service behind Nginx on a self-hosted VPS, alongside the backend — see the backend's [`deploy/README.md`](../WebProfileIFA-Backend/deploy/README.md) for the full production deployment process. Any other Next.js-compatible host also works, as long as `API_URL` points at the deployed backend and the Google OAuth redirect URI is updated to match.
