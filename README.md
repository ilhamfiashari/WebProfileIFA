# WebProfileIFA — Frontend

Personal portfolio website for Ilham Firman Ashari, Informatics lecturer at Institut Teknologi Sumatera (ITERA). Built with Next.js 16 (App Router, Turbopack), with dynamic content served by a companion [NestJS backend](../WebProfileIFA-Backend) via SQLite/Prisma, interactive networking/security/IoT labs, an interactive 3D studio hero, a Google-authenticated thesis-supervision (bimbingan) portal for advisees, an academic-advising (perwalian) & quality-assurance RAG portal, and a password/Google/MFA-authenticated admin panel. Production runs as a Docker container behind the host's Nginx; see [Deploy](#deploy).

## Stack

- **Framework:** Next.js 16 (App Router, Turbopack) and React 19. Route interception/redirects, nonce CSP headers, maintenance checks, and sliding session renewal run in `src/proxy.ts`.
- **Styling & Themes:** Tailwind CSS v4, with independent theme systems for the public site (`(public)/public.css`) and admin panel (`(admin)/admin.css`), supporting Light, Dark, Retro, Cyberpunk, Aurora, Synthwave, and Paper modes.
- **Interactive 3D Studio & About Scene:** Built with Three.js (`three`), GSAP, and Framer Motion — featuring interactive desk props, a hologram phone menu summary, GPS globe location popup, Web Audio sound effects, neural male voice narration for the desk mascot, and configurable About flight scenes (Tropical Coast / Cyberpunk City) with F-35 360° views and robot evolution modes.
- **UI Primitives & Editor:** Radix UI (`dialog`, `dropdown-menu`, `tabs`, `toast`, `tooltip`, `accordion`) + shadcn-style components on the public site, TailAdmin-based components (`src/components/ui`) in the admin panel, and Tiptap (`@tiptap/*`) for rich CMS content editing.
- **Unified Portal Entry:** Shared responsive light/dark two-column entry shell (`src/components/portal-entry/PortalEntry.tsx` & `PortalPreview.tsx`) used consistently across `/login-admin-ifa`, `/login-admin-ifa/verify`, `/forgot-password`, `/reset-password`, `/dashboard-mahasiswa`, and `/perwalian-mhs-ifa`.
- **Interactive Labs (`/labs` & `/api/lab-sim/[id]`):** 28 self-contained HTML simulators (`src/data/simulations/`) covering DNS, HTTP, SMTP/FTP, Cryptography, Perimeter & Multi-Layer Security, Wi-Fi/BLE/4G-5G/Mobile IP, NAT/PAT & VPN (WireGuard vs OpenVPN), SDN/OpenFlow & NFV, and MQTT/CoAP (with interactive 8-bit `Class.Detail` code breakdown) & Edge–Fog–Cloud. Embedded directly inside blog articles via `/labs/<id>` and served with per-request nonce CSP, shared `lab-heading.css`, and an automatic iframe resize bridge.
- **Markdown & Code Highlighting:** Blog and project content rendered via `react-markdown` + `remark-gfm` + `rehype-pretty-code` (`shiki`), with HTML skipped (`skipHtml`) and URLs validated (`safeHref`).
- **Forms:** `react-hook-form` + `zod`.
- **Auth (Admin Panel):** JWT issued by the backend, stored as an `httpOnly` cookie, and forwarded through Next.js route handlers (BFF pattern) so tokens never reach client-side JS. Supports username/password, Google OAuth, and MFA (email OTP, WebAuthn passkeys via `@simplewebauthn/browser`, TOTP authenticator app, and recovery codes).
- **Auth (Public Site & Student Portals):** "Sign in with Google" using `jose`-signed, sliding-expiry session cookies (renewed in `proxy.ts`) to gate course material PDFs/enrolment keys and authenticate thesis advisees (`/dashboard-mahasiswa`, self-booking, riwayat bimbingan, notifications).
- **Languages (ID / EN):** Bilingual across the public site, student portals, and admin panel. `useT()` / `getT()` translate UI strings using dictionaries in `src/i18n/dictionary/*`, persisted via the `lang` cookie. CMS content supports ID/EN translations via the admin translation editor.
- **Public Navigation & Site Settings:** Desktop navbar surfaces primary links and folds overflow items into **More**; visible public sections are admin-controlled (`Site Settings → Menu Publik`) and enforced server-side with `assertMenuVisible()` (direct URL visits return 404 when hidden).
- **Maintenance Mode:** `src/proxy.ts` reads the backend maintenance toggle (10 s cache) and rewrites non-exempt routes to `/maintenance`, with optional automatic scheduled end time and admin session bypass.
- **Weather-Aware Dashboard Hero:** Student, admin, and perwalian dashboards display day/night + live weather status via `/api/dashboard/weather` (Open-Meteo), respecting `prefers-reduced-motion`.

## Project Structure

```text
src/
  app/
    (public)/               # Public site (home, about, courses, blog, projects, experience, education, skills, calendar, certifications, contact)
      (root)/               # Main public pages + interactive mini-computer CLI
      labs/                 # Interactive networking/security/IoT simulator pages
      dashboard-mahasiswa/  # Thesis advisee portal (self-booking, riwayat bimbingan, progress)
      perwalian-mhs-ifa/    # Student academic advising (perwalian) portal & RAG chatbot
      announcement-web/     # Mandatory first-visit announcement acknowledgement gate
      validasi-logbook/     # Public QR verification for generated thesis logbooks
      validasi-persetujuan/ # Public QR verification for thesis approval letters
      validasi-turnitin/    # Public QR verification for Turnitin / BAP certificates
      undangan-bimbingan/   # Thesis supervision invitation booking landing page
      verifikasi-login/     # Visitor/student MFA verification screen
      _components/, _config/, _lib/, _hooks/
    (admin)/                # Admin panel & authentication flows
      admin-ifa/            # Protected CMS, bimbingan, chatbots, SEO, backup & security dashboards
      login-admin-ifa/      # Admin login (+ /verify MFA screen) using PortalEntry
      forgot-password/      # Admin password reset request using PortalEntry
      reset-password/       # Admin password reset form using PortalEntry
      _components/, _lib/
    api/                    # Next.js BFF proxy, Google OAuth, weather, newsletter/bookmarks, lab-sim/[id], uploaded files
  components/
    portal-entry/           # Unified login/entry split layout & interactive preview stage
    common/, ui/, form/     # Shared UI primitives and TailAdmin components
  data/simulations/         # 28 standalone HTML/SVG networking, security & IoT lab simulators
  docs/blog/                # Synchronized blog Markdown sources for lab articles
```

## Getting Started

**1. Install dependencies**
```bash
npm install
```

**2. Configure environment**

Copy `.env.example` to `.env.local` and fill in backend URL, Google OAuth credentials, session secrets, `INTERNAL_API_SECRET`, and allowed material email domains. Keep real secrets in `.env.local` only (gitignored).

**3. Run the backend**

Start the companion [NestJS backend](../WebProfileIFA-Backend) (default `http://localhost:3000/api`).

**4. Run the dev server**
```bash
npm run dev
```

Visit `http://localhost:3001`.

**Docker (optional).** The repository includes a multi-stage `Dockerfile` running Next.js standalone as a non-root user. Full stack compose orchestration lives in `WebProfileIFA-Backend/deploy/docker`. `NEXT_PUBLIC_SITE_URL` is passed at build time and drives the origin check (mismatches trigger HTTP 403 on login/mutations).

## Admin Panel

Grouped sidebar (`Akademik`, `Konten Website`, `SEO & Situs`, `Pengguna & Sistem`):

- **Bimbingan:** Advisee roster, weekly class/bimbingan schedule, booking requests, plagiarism/Turnitin checks, activity logs, QR-verified logbook & approval-letter PDFs, and rich-text **Pengumuman** with live email preview + dashboard notifications.
- **Chatbot Perwalian & Penjaminan Mutu:** Document-grounded RAG chatbots (PDF, Word, Markdown, spreadsheets, Google Docs/Sheets/Slides imports), settings, conversation logs, and stats.
- **Konten Website:** Blog posts (with embedded interactive `/labs/*` simulators), projects, courses & gated meeting materials, education, skills, experience, certifications, media library, taxonomy, comments, and feedback reports.
- **SEO & Site Settings:** Per-page SEO scoring, meta generators, public menu visibility, code theme, About 3D opening scene selector, and scheduled maintenance mode.
- **Security, Roles & Backup:** Role-based module permissions and upload rules, site users, active admin/user sessions, login attempts, Riwayat Keamanan, MFA management (Email OTP / Passkey / TOTP / recovery codes), Activity Logs, and Backup & Restore.

## Security & CI/CD

Reviewed against the **CWE Top 25**:
- **XSS / CSP:** Markdown rendered without raw HTML; embedded simulators served from `/api/lab-sim/[id]` under a strict per-request nonce CSP (`script-src 'nonce-...'`, `connect-src 'none'`, zero inline event handlers); strict HTML escaping for emails/announcements.
- **CSRF & Origin Protection:** `SameSite=Lax` `httpOnly` cookies plus Origin / `Sec-Fetch-Site` verification (`isTrustedMutation`) and signed OAuth `state` bound to a nonce cookie.
- **BFF Isolation:** Admin JWTs stay strictly server-side inside `httpOnly` cookies; student self-service endpoints require signed short-lived service tokens.
- **Automated Workflows (`.github/workflows/`):** `ci.yml`, `codeql.yml`, `image-scan.yml` (Trivy), `security.yml`, and `auto-security-maintenance.yml` (Dependabot auto-merge & weekly `npm audit fix`).
- **Dependencies:** `npm audit` reports **0 vulnerabilities**. Temporary `overrides` in `package.json` (`css-what`, `fast-glob` → `tinyglobby`, `@typescript-eslint/typescript-estree` → `minimatch`) pin patched transitive packages until upstream Next/ESLint chains bump them.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Next.js dev server (Turbopack) on port `3001` |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint across the codebase |
| `npm run biome-write` | Format files with Biome |
| `node scripts/check-i18n.mjs` | Verify ID/EN dictionary coverage and wrapped strings |
| `npx tsc --noEmit` | Run TypeScript type checks |

## Deploy

Production runs frontend and backend as **two Docker containers** behind host Nginx on a self-hosted VPS. Releases are built locally for `linux/amd64` and shipped from the backend repo using `WebProfileIFA-Backend/deploy/docker/deploy-server.sh`, which enforces clean pushed commits on both repos, takes a pre-deploy SQLite snapshot, health-checks the deployment, and automatically rolls back on failure. See [`deploy/README.md`](../WebProfileIFA-Backend/deploy/README.md) for details.
