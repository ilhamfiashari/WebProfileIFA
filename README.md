# WebProfileIFA — Frontend

Personal portfolio website for Ilham Firman Ashari, Informatics lecturer at Institut Teknologi Sumatera (ITERA). Built with Next.js (App Router), with dynamic content served by a companion [NestJS backend](../WebProfileIFA-Backend) via SQLite/Prisma, plus a password/Google-authenticated admin panel for managing that content.

## Stack

- **Framework:** Next.js 16 (App Router, Turbopack)
- **Styling:** Tailwind CSS v4, `next-themes` (7-theme switcher: light/dark/retro/cyberpunk/paper/aurora/synthwave)
- **UI primitives:** Radix UI (dialog, dropdown menu, tabs, toast, tooltip, accordion) + shadcn-style components, `framer-motion` for page/section transitions
- **Forms:** `react-hook-form` + `zod`
- **Content:** Blog posts, projects, courses & materials, education, skills, experience, certifications, and the class schedule are all fetched from the NestJS backend
- **Markdown:** blog/project content rendered via `react-markdown` + `remark-gfm`
- **Auth (admin panel):** JWT issued by the backend, stored as an httpOnly cookie, forwarded through Next.js route handlers (BFF pattern) — the token never reaches client-side JS. Password login and "Sign in with Google" are both supported.
- **Auth (public site):** optional "Sign in with Google" for visitors, used to gate downloadable course materials and the LMS enrol key to campus email accounts — the rest of the site needs no account
- **File uploads:** course-material PDFs and content images (PNG/JPG) are uploaded through the admin panel and proxied to the backend; images are served back through a public route, PDFs through an account-gated one

## Project structure

```
src/app/
  (public)/          # Public-facing site (home, courses, blog, projects, experience, education, skills, calendar, certifications, contact)
    (root)/           # Route pages, sharing the nav/footer shell
    _components/       # Page-local components (not routable)
    _config/            # Site config: routes, page copy, socials
    _lib/, _hooks/       # Page-local utilities and hooks
  (admin)/            # Admin panel (CRUD for all content types, contact messages, site users, settings)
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
