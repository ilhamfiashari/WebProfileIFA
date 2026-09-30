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

- Application user (`APP_USER`): the user that invoked `sudo` (fallback: `webprofile`) — this is who
  checks out and builds the source, not necessarily who runs the service. Pass it explicitly when
  it differs per service (e.g. a personal login account owns `frontend-source` and builds it, while
  `webprofile-frontend.service` still runs as `webprofile`).
- Application group (`APP_GROUP`, default `webprofile`): the group both systemd services actually
  run as. The built frontend artifact is group-owned by this and made group-writable, so the
  running service can write its own runtime state (e.g. the Next.js image-optimization cache)
  even when `APP_USER` is a different account.
- Backend source: `/var/www/WebProfileIFA/backend`
- Frontend source: `/var/www/WebProfileIFA/frontend-source`
- Frontend runtime: `/var/www/WebProfileIFA/frontend-standalone`
- Backend environment: `/etc/webprofile/backend.env`
- Frontend environment: `/etc/webprofile/frontend.env` (optional unless OAuth is enabled)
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
# URL encoded in the approved logbook and Turnitin certificate QR. Never point
# this at localhost in production; HTTPS is enforced by the backend.
PUBLIC_APP_URL="https://ilhamfirmanashari.my.id"
# Optional when the Word template lives outside the sibling frontend project.
# TURNITIN_CERTIFICATE_TEMPLATE_PATH="/srv/templates/Surat Keterangan Cek Turnitin TA Mahasiwa.docx"
# TURNITIN_SIGNER_NAME="Nama penandatangan resmi"
# TURNITIN_SIGNER_NIP="NIP penandatangan resmi"
# Provide these if the server does not have Times New Roman installed. PDF
# generation intentionally stops rather than substituting a different font.
TURNITIN_TNR_REGULAR_FONT_PATH="/srv/fonts/Times New Roman.ttf"
TURNITIN_TNR_BOLD_FONT_PATH="/srv/fonts/Times New Roman Bold.ttf"
SMTP_HOST="smtp.example.com"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="admin@example.com"
SMTP_PASSWORD="use-an-SMTP-credential-or-app-password"
SMTP_FROM="Ilham Firman Ashari <admin@example.com>"
```

The environment file must remain owned by `root:webprofile` with mode `640`.
For Google or Google Workspace SMTP, use an app password when the organization
allows it; never store the account's normal password in this file.

## Google OAuth login

The backend only verifies Google ID tokens, so add the OAuth client ID to
`/etc/webprofile/backend.env`:

```dotenv
GOOGLE_OAUTH_CLIENT_ID="your-client-id.apps.googleusercontent.com"
```

The frontend performs the authorization-code exchange. Store its server-only
configuration in `/etc/webprofile/frontend.env`:

```dotenv
GOOGLE_OAUTH_CLIENT_ID="your-client-id.apps.googleusercontent.com"
GOOGLE_OAUTH_CLIENT_SECRET="your-client-secret"
GOOGLE_OAUTH_REDIRECT_URI="https://ilhamfirmanashari.my.id/api/auth/google/callback"
USER_SESSION_SECRET="replace-with-at-least-48-random-bytes"
SUPERADMIN_EMAIL="firman.ashari@if.itera.ac.id"
ALLOWED_MATERIAL_EMAIL_DOMAIN="if.itera.ac.id"
```

Keep both environment files outside Git, owned by `root:webprofile`, and mode
`640`. After editing the frontend unit or either environment file, run
`systemctl daemon-reload` and restart the affected service.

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
