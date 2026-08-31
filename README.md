# WebProfileIFA — Backend

NestJS API backing [Ilham Firman Ashari's portfolio site](../WebProfileIFA-FrontEnd). Serves blog posts and projects to the public site and exposes an authenticated admin API for managing that content, backed by SQLite via Prisma.

## Stack

- **Framework:** NestJS 11
- **Database:** SQLite, via Prisma ORM
- **Auth:** JWT (`@nestjs/jwt` + Passport), admin passwords hashed with bcrypt
- **Security:** `helmet`, CORS restricted to the configured frontend origin, global `ValidationPipe` (whitelist + transform)

## Modules

| Module | Responsibility |
| --- | --- |
| `auth` | Admin login, JWT issuance/guards, password change, email password reset |
| `posts` | Blog post CRUD (admin) + public read endpoints |
| `projects` | Project CRUD (admin) + public read endpoints |
| `contact` | Public contact form submissions |
| `prisma` | Prisma client provider |

The frontend's admin panel talks to the admin-only endpoints through a BFF proxy (Next.js route handlers) that holds the JWT in an httpOnly cookie — the token itself is never exposed to this API's public endpoints or to client-side JS.

## Data model

`Post` and `Project` share the same shape (slug, title, summary, content as Markdown, image, `published`/`publishedAt`), plus `ContactMessage` for form submissions and `AdminUser` for admin login credentials. See `prisma/schema.prisma` for the full schema.

## Getting started

**1. Install dependencies**
```bash
npm install
```

**2. Configure environment**

Copy `.env.example` to `.env` and set:
```
DATABASE_URL="file:./dev.db"
FRONTEND_URL="http://localhost:3001"   # origin allowed to call this API with credentials
JWT_SECRET="<generate your own — see .env.example>"
JWT_EXPIRES_IN="2h"
ADMIN_EMAIL="admin@example.com"
PASSWORD_RESET_URL_BASE="http://localhost:3001"
SMTP_HOST="smtp.example.com"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="admin@example.com"
SMTP_PASSWORD="<SMTP credential or app password>"
SMTP_FROM="WebProfileIFA <admin@example.com>"
```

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

Any Node host works. Make sure `DATABASE_URL`, `FRONTEND_URL`, `JWT_SECRET`,
`ADMIN_EMAIL`, `PASSWORD_RESET_URL_BASE`, and the SMTP variables are set for
the target environment. `FRONTEND_URL` must match the deployed frontend's
origin because CORS is locked down to it. Keep SMTP credentials only in the
server environment; never expose them through `NEXT_PUBLIC_*` variables.
