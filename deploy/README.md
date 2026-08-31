# Production deployment

WebProfileIFA runs on the VPS with this layout:

- NestJS backend: `127.0.0.1:3000`
- Next.js frontend: `127.0.0.1:3001`
- Public entrypoint: Nginx for `ilhamfirmanashari.my.id`
- Application root: `/var/www/WebProfileIFA`

Both Node.js services are bound to loopback. Only Nginx listens on public ports
80 and 443.

## Deploy an update

The deployment script updates both repositories, builds them, applies pending
Prisma migrations, creates the Next.js standalone artifact, restarts both
services, and verifies the local health endpoints:

```bash
cd /var/www/WebProfileIFA/backend
sudo ./deploy/deploy-production.sh
```

The default target is `all`. A single service can also be deployed when needed:

```bash
sudo ./deploy/deploy-production.sh backend
sudo ./deploy/deploy-production.sh frontend
sudo ./deploy/deploy-production.sh all
```

Defaults expected by the script:

- Application user: the user that invoked `sudo` (fallback: `webprofile`)
- Backend source: `/var/www/WebProfileIFA/backend`
- Frontend source: `/var/www/WebProfileIFA/frontend-source`
- Frontend runtime: `/var/www/WebProfileIFA/frontend-standalone`
- Backend environment: `/etc/webprofile/backend.env`
- Git branch: `main`

Any default can be overridden for a different server layout:

```bash
sudo \
  APP_ROOT=/srv/webprofile \
  BACKEND_SOURCE_DIR=/srv/webprofile/api \
  FRONTEND_SOURCE_DIR=/srv/webprofile/web \
  ./deploy/deploy-production.sh
```

The frontend is assembled in a staging directory before activation. The last
working artifact is kept at `frontend-standalone.previous` and is restored
automatically if the new frontend fails its service or HTTP health-check.

The script requires `git`, Node.js/npm, `rsync`, `curl`, `sudo`, and systemd.

## Password-reset email

The forgot-password flow reads its SMTP configuration from the backend
environment file at `/etc/webprofile/backend.env`. Add these entries before
deploying the feature:

```dotenv
ADMIN_EMAIL="admin@example.com"
PASSWORD_RESET_URL_BASE="https://ilhamfirmanashari.my.id"
SMTP_HOST="smtp.example.com"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="admin@example.com"
SMTP_PASSWORD="use-an-SMTP-credential-or-app-password"
SMTP_FROM="WebProfileIFA <admin@example.com>"
```

The environment file must remain owned by `root:webprofile` with mode `640`.
For Google or Google Workspace SMTP, use an app password when the organization
allows it; never store the account's normal password in this file.

Before reloading Nginx, always run:

```bash
nginx -t
```

To provision or replace the TLS certificate, run:

```bash
certbot --nginx \
  -d ilhamfirmanashari.my.id \
  -d www.ilhamfirmanashari.my.id \
  --redirect
```
