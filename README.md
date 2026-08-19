# WebProfileIFA — Frontend

Personal portfolio website for Ilham Firman Ashari, Informatics lecturer at Institut Teknologi Sumatera (ITERA). Built with Next.js (App Router), with dynamic content (blog posts and projects) served by a companion [NestJS backend](../WebProfileIFA-Backend) via SQLite/Prisma, and a password-protected admin panel for managing that content.

## Stack

- **Framework:** Next.js 16 (App Router, Turbopack)
- **Styling:** Tailwind CSS v4, `next-themes` (7-theme switcher: light/dark/retro/cyberpunk/paper/aurora/synthwave)
- **UI primitives:** Radix UI + shadcn-style components, `framer-motion` for page/section transitions
- **Forms:** `react-hook-form` + `zod`
- **Content:** Blog posts and projects are fetched from the NestJS backend and rendered as Markdown via `next-mdx-remote`
- **Auth (admin panel):** JWT issued by the backend, stored as an httpOnly cookie, forwarded through Next.js route handlers (BFF pattern) — the token never reaches client-side JS

## Project structure

```
src/app/
  (public)/          # Public-facing site (home, projects, blogs, experience, skills, contact)
    (root)/           # Route pages, sharing the nav/footer shell
    _components/       # Page-local components (not routable)
    _config/            # Site config: routes, pages copy, experience, skills, socials
    _lib/, _hooks/       # Page-local utilities and hooks
  (admin)/            # Admin panel (CRUD for posts/projects, contact messages)
  api/                # Route handlers, incl. the admin BFF proxy and public contact form
```

The `(public)` and `(admin)` route groups keep their own colocated components/config under `_`-prefixed folders so neither section collides with the other.

## Getting started

**1. Install dependencies**
```bash
npm install
```

**2. Configure environment**

Copy `.env.example` to `.env.local` and set:
```
API_URL=http://localhost:3000/api   # NestJS backend
```

**3. Run the backend**

This app expects the [NestJS backend](../WebProfileIFA-Backend) running (default `http://localhost:3000`) for blog posts, projects, and the contact form to work.

**4. Run the dev server**
```bash
npm run dev
```

Visit `http://localhost:3001`.

## Content management

Blog posts and projects are managed through the admin panel (JWT-authenticated, not linked from the public nav) rather than local Markdown/MDX files. Static page copy (Experience, Skills, site metadata) lives in `src/app/(public)/_config/`.

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run lint` | Lint the project |

## Deploy

Any Next.js-compatible host works (Vercel, etc.) — just make sure `API_URL` points at the deployed backend.
