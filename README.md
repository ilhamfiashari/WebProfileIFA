# WebProfileIFA — Frontend

Personal portfolio website for Ilham Firman Ashari, Informatics lecturer at Institut Teknologi Sumatera (ITERA). Built with Next.js (App Router), with dynamic content served by a companion [NestJS backend](../WebProfileIFA-Backend) via SQLite/Prisma, a Google-authenticated thesis-supervision (bimbingan) portal for his advisees, and a password/Google-authenticated admin panel for managing all of it.

## Stack

- **Framework:** Next.js 16 (App Router, Turbopack). Route interception/redirects run in `src/proxy.ts` — Next 16's renamed `middleware.ts` (same API, new file/export name).
- **Styling:** Tailwind CSS v4, with two independent hand-rolled theme systems (not the `next-themes` package) — the public site (`(public)/public.css`) and the admin panel (`(admin)/admin.css`) each expose their own light/dark/retro/cyberpunk/paper/aurora/synthwave switcher, sharing the theme *names* but not the CSS variables, so each side can be reskinned independently
- **UI primitives:** Radix UI (dialog, dropdown menu, tabs, toast, tooltip, accordion) + shadcn-style components on the public site, a separate TailAdmin-based component set (`src/components/ui`) on the admin side; `framer-motion` for page/section transitions
- **Forms:** `react-hook-form` + `zod`
- **Content:** Blog posts, projects, courses & materials, education, skills, experience, certifications, and the class/bimbingan schedule are all fetched from the NestJS backend
- **Markdown:** blog/project content rendered via `react-markdown` + `remark-gfm`
- **Auth (admin panel):** JWT issued by the backend, stored as an httpOnly cookie, forwarded through Next.js route handlers (BFF pattern) — the token never reaches client-side JS. Password login and "Sign in with Google" are both supported.
- **Auth (public site & bimbingan portal):** "Sign in with Google" for visitors — signs into a `jose`-signed, sliding-expiry session cookie (renewed on every request in `proxy.ts`), used to gate downloadable course materials/LMS enrol key to campus email accounts, and to authenticate thesis advisees into `/dashboard-mahasiswa` (jadwal self-booking, riwayat bimbingan, progress notifications). The rest of the public site needs no account.
- **File uploads:** course-material PDFs and content images (PNG/JPG) are uploaded through the admin panel and proxied to the backend; images are served back through a public route, PDFs through an account-gated one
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
  (admin)/            # Admin panel (CRUD for all content types, bimbingan roster/schedule, contact messages, site users, site settings)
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

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run lint` | Lint the project |

## Deploy

Runs as a systemd service behind Nginx on a self-hosted VPS, alongside the backend — see the backend's [`deploy/README.md`](../WebProfileIFA-Backend/deploy/README.md) for the full production deployment process. Any other Next.js-compatible host also works, as long as `API_URL` points at the deployed backend and the Google OAuth redirect URI is updated to match.
