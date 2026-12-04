# Production deployment

WebProfileIFA runs on a single self-hosted VPS (AlmaLinux 10, x86_64, 2 GB RAM, SELinux enforcing) as **two Docker containers behind the host's Nginx**:

```
internet ─► Nginx (host, :80/:443, TLS, HTTP/2, rate limits)
              └─► 127.0.0.1:3001 ─► frontend container (Next.js)
                                      └─► backend:3000 (compose network only) ─► backend container (NestJS + SQLite)
```

- Only Nginx listens on public ports. The frontend is published on `127.0.0.1:3001` only; the backend is **not published at all** — the frontend reaches it over the compose network.
- State lives in four named volumes: `db` (SQLite), `uploads`, `backups`, `next-cache`.
- Both containers run as a non-root user with a read-only root filesystem, all Linux capabilities dropped and `no-new-privileges`.

| Where | What |
| --- | --- |
| `/opt/webprofile-docker/` (root-only, mode 750) | `docker-compose.yml` (a copy of [`docker/docker-compose.server.yml`](docker/docker-compose.server.yml)), `.env` (`IMAGE_TAG`, `SITE_URL`, `FRONTEND_PORT`, `TZ`), `backend.env`, `frontend.env` (mode 600), `fonts/` |
| Docker volumes `webprofileifa_{db,uploads,backups,next-cache}` | All persistent data |
| `/etc/nginx/conf.d/webprofile.conf` | Nginx site (source of truth in this repo: [`nginx/webprofile.conf`](nginx/webprofile.conf)) |

Because `/opt/webprofile-docker` is root-only, always run compose with an explicit project directory:

```bash
sudo docker compose --project-directory /opt/webprofile-docker ps
```

## Ship a release

Everything is driven from your own machine, in this directory (`deploy/docker`):

```bash
./deploy-server.sh --dry-run   # show the plan, change nothing
./deploy-server.sh             # confirm with y, or pass -y
```

What it does:

1. Checks that **both repositories are clean and pushed** (`HEAD == origin/main`). The image tag is `<backend-sha>-<frontend-sha>`, so every running release maps to exact commits.
2. Builds `linux/amd64` images with [`build-images.sh`](docker/build-images.sh) (the server only has 2 GB of RAM — it never runs `npm ci` or `next build`) and saves them to one tarball in `dist-images/` (git-ignored; delete it afterwards, it is ~350 MB).
3. Uploads the tarball, verifies its SHA-256 on the server and `docker load`s it.
4. Feeds [`server-apply.sh`](docker/server-apply.sh) to the server over ssh, which:
   - takes a consistent database snapshot (`VACUUM INTO`) next to the database as `pre-deploy-<timestamp>.db` (last 5 are kept);
   - switches `IMAGE_TAG` in `/opt/webprofile-docker/.env` and runs `docker compose up -d --no-build`;
   - waits for both containers to be healthy, then smoke-tests `127.0.0.1:3001/robots.txt` and the public `/login-admin-ifa`;
   - **rolls back to the previous tag automatically** if any step fails (detection plus rollback takes about 90 seconds);
   - removes old image tags, never one that any container still references.
5. The deploy only counts as done if the server script printed `DEPLOY_OK`; the client treats anything else as failed.

Overrides: `SERVER`, `REMOTE_DIR`, `SITE_URL`, `SMOKE_URL`, `FRONTEND_CONTEXT`, `PRUNE=0`. `SITE_URL` is baked into the frontend image at build time (it drives the frontend's CSRF/origin check), so it must be the exact public URL.

Things to know:

- Migrations run automatically when the backend container starts (`prisma migrate deploy`) and are forward-only. If a failed release already applied migrations, the code is rolled back but the schema stays newer; the script says so and the pre-deploy snapshot is the recovery point. The database is never restored automatically.
- Each release uploads both images even when only one changed.
- Never run two backends against the same data: the cron jobs and the SQLite file assume a single instance.

### Manual operations

```bash
D="sudo docker compose --project-directory /opt/webprofile-docker"
$D ps                              # status and health
$D logs -f backend                 # follow logs
$D restart backend                 # restart one container
$D up -d --force-recreate          # apply changes to backend.env / frontend.env
sudo docker exec webprofileifa-backend-1 node dist/scripts/seed-admin.js   # create the first admin
sudo docker exec webprofileifa-backend-1 node dist/scripts/reset-admin-mfa.js   # lock-out recovery
```

Changes to `backend.env` / `frontend.env` take effect only after the containers are recreated (`up -d --force-recreate`), not by `restart`.

## Environment files

`backend.env` and `frontend.env` hold the secrets, are owned by root with mode 600, and never go into Git. Values may be written with or without double quotes. Compose sets these itself, and its values override the env file, so they are left out of the env files: `NODE_ENV`, `HOST`, `PORT`, `DATABASE_URL` (`file:./data/dev.db`, relative to `prisma/` so backup/restore resolves it correctly), `FRONTEND_URL`, `API_URL`, `HOSTNAME`, `TZ`.

`INTERNAL_API_SECRET` must be identical in both files.

### Password-reset e-mail and QR links

```dotenv
ADMIN_EMAIL="admin@example.com"
PASSWORD_RESET_URL_BASE="https://ilhamfirmanashari.my.id"
# URL encoded in the approved logbook and Turnitin certificate QR. Never point
# this at localhost in production; HTTPS is enforced by the backend.
PUBLIC_APP_URL="https://ilhamfirmanashari.my.id"
# TURNITIN_SIGNER_NAME="Official signer name"
# TURNITIN_SIGNER_NIP="Official signer NIP"
SMTP_HOST="smtp.example.com"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="admin@example.com"
SMTP_PASSWORD="use-an-SMTP-credential-or-app-password"
SMTP_FROM="Ilham Firman Ashari <admin@example.com>"
```

For Google or Google Workspace SMTP use an app password when the organization allows it; never store the account's normal password. **Leave `SMTP_HOST` empty in any test stack** — otherwise real e-mails go to the addresses in the database.

### Google OAuth login

The backend only verifies Google ID tokens, so `backend.env` needs the client ID:

```dotenv
GOOGLE_OAUTH_CLIENT_ID="your-client-id.apps.googleusercontent.com"
```

The frontend performs the authorization-code exchange; its server-only configuration goes in `frontend.env`:

```dotenv
GOOGLE_OAUTH_CLIENT_ID="your-client-id.apps.googleusercontent.com"
GOOGLE_OAUTH_CLIENT_SECRET="your-client-secret"
GOOGLE_OAUTH_REDIRECT_URI="https://ilhamfirmanashari.my.id/api/auth/google/callback"
USER_SESSION_SECRET="replace-with-at-least-48-random-bytes"
SUPERADMIN_EMAIL="firman.ashari@if.itera.ac.id"
ALLOWED_MATERIAL_EMAIL_DOMAIN="if.itera.ac.id"
```

### PDF templates and fonts

Logbook, Turnitin and approval-letter PDFs are drawn onto the committed templates in `assets/pdf-templates` (verified text-identical to converting the Word originals), so **no LibreOffice is needed** and the `LOGBOOK_TEMPLATE_PATH` / `TURNITIN_CERTIFICATE_TEMPLATE_PATH` / `LOGBOOK_SOFFICE_PATH` variables must stay unset (setting a template path makes the backend try to convert that Word file with LibreOffice, which the image does not contain).

The Turnitin certificate embeds a Times-compatible font and stops rather than substituting another. The compose file mounts `/opt/webprofile-docker/fonts` read-only at `/fonts` (Liberation Serif Regular and Bold) and sets `TURNITIN_TNR_REGULAR_FONT_PATH` / `TURNITIN_TNR_BOLD_FONT_PATH` itself.

## Data, backups and maintenance mode

- **Backup & Restore** in the admin panel writes database + uploads backups into the `backups` volume (an optional daily automatic backup at 02:00, with a configurable retention period). A restore replaces the database and makes the backend exit; the container restart policy brings it straight back.
- **Pre-deploy snapshots** (`pre-deploy-*.db`) sit beside `dev.db` in the `db` volume.
- **Off-server copy.** Backups on the same machine do not survive losing the machine. To copy a consistent database snapshot out:

  ```bash
  sudo docker exec webprofileifa-backend-1 node -e "const {PrismaClient}=require('@prisma/client');(async()=>{const p=new PrismaClient();await p.\$executeRawUnsafe('VACUUM INTO ?','/app/prisma/data/manual.db');await p.\$disconnect()})()"
  sudo docker cp webprofileifa-backend-1:/app/prisma/data/manual.db /tmp/manual.db
  ```

  then `scp` it away and delete the temporary copies. Treat such archives as secrets (real student data; the env files if you include them).
- **Maintenance mode** (Admin → Site Settings) serves a maintenance screen to visitors; `/login-admin-ifa` and the admin panel stay reachable. If an end time is set, maintenance switches itself off when that time passes.

## Nginx (host)

The site config lives in [`nginx/webprofile.conf`](nginx/webprofile.conf): HTTP/2, HTTP→HTTPS redirect, per-IP rate limits on admin login, forgot/reset password and the contact form, and request-size caps per upload endpoint. To install or update it:

```bash
sudo cp -p /etc/nginx/conf.d/webprofile.conf /etc/nginx/conf.d/webprofile.conf.backup-$(date +%Y%m%d%H%M%S)
sudo install -m 644 nginx/webprofile.conf /etc/nginx/conf.d/webprofile.conf
sudo bash nginx/install-error-pages.sh          # installs the fallback files, validates, then reloads
```

Use `sudo bash nginx/install-error-pages.sh` on an existing host to add the fallback without replacing site-specific Nginx settings. Nginx serves these pages directly for errors it generates, including 502 when the frontend is unavailable. Requests under `/api` receive a JSON body. Upstream responses pass through so Next.js can render its own error pages and keep the API's response headers.

Provision or replace the TLS certificate with:

```bash
certbot --nginx -d ilhamfirmanashari.my.id -d www.ilhamfirmanashari.my.id --redirect
```

To also reject direct IP hits and unknown `Host` headers at the host Nginx layer (only if no other file in `/etc/nginx/conf.d/` sets `default_server`), install [`nginx/reject-unknown-hosts.conf`](nginx/reject-unknown-hosts.conf) as `/etc/nginx/conf.d/00-reject-unknown-hosts.conf` before running `nginx -t && systemctl reload nginx`.

### DNS & anti-hijacking monitor

`.github/workflows/dns-integrity.yml` runs `deploy/ci/check-dns-integrity.mjs` every 6 hours to verify authoritative `NS`, `A`, `CAA`, absence of wildcard DNS, HTTP→HTTPS redirects, HSTS headers, and Googlebot/browser content integrity. If you migrate DNS (for example to Cloudflare) or enable DNSSEC, set the corresponding repository variables in GitHub Actions (`DNS_EXPECTED_NS`, `DNS_EXPECTED_ROOT_IPS`, `REQUIRE_DNSSEC=true`, etc.).

## Setting up a new server (RHEL family)

Notes from the AlmaLinux 10 setup; adapt for other distributions.

1. **Install Docker CE** from the official repository (`https://download.docker.com/linux/centos/docker-ce.repo`; verify the GPG fingerprint `060A 61C5 1B55 8A7F 742B 77AA C52F EB6B 621E 9F35`) plus `iptables-nft` (the minimal image has no `iptables`).
2. **Kernel modules.** Docker's networking needs `br_netfilter`, `xt_addrtype`, `xt_conntrack` and `overlay`, which on EL10 come from `kernel-modules-extra`. Install the package **matching the running kernel** and persist the modules in `/etc/modules-load.d/docker.conf`. After every kernel update make sure the matching `kernel-modules-extra` is installed, or Docker will not start. Never reboot a production server without a maintenance window.
3. **`/etc/docker/daemon.json`:**

   ```json
   { "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" },
     "live-restore": true, "ip": "127.0.0.1", "selinux-enabled": true }
   ```

4. **SELinux stays enforcing.** Named volumes work as is; a bind mount needs the `:z` option (the fonts mount uses it). Do **not** add the deploy user to the `docker` group (it is root-equivalent); use `sudo docker`.
5. Create `/opt/webprofile-docker` (root, mode 750) with the compose file, `.env`, the two env files and `fonts/`, then deploy once with `deploy-server.sh` and create the first admin.

## Running the stack locally

[`docker/docker-compose.yml`](docker/docker-compose.yml) is the build-from-source variant for a laptop (frontend + backend, plus an optional unprivileged Nginx under `--profile proxy`). See the backend README for the quick start.

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Login returns HTTP 403 | `SITE_URL` (baked into the frontend at build time) does not match the URL in the browser. Rebuild with the right value. |
| `docker compose` says permission denied / cannot `cd /opt/webprofile-docker` | The directory is root-only; use `sudo docker compose --project-directory /opt/webprofile-docker …`. |
| Docker does not start after a kernel update | Missing `kernel-modules-extra` for the running kernel (see above). |
| Health check fails right after `up` but containers are fine a minute later | The backend needs about 20 seconds to start on this VPS; the deploy script waits up to four minutes. |
| PDF generation fails for Turnitin certificates | The font mount or `TURNITIN_TNR_*_FONT_PATH` is wrong, or a `*_TEMPLATE_PATH` variable was set (see PDF templates). |

## Emergency rollback to the legacy systemd stack

The old systemd units are kept (disabled) as a last resort. They are guarded by a drop-in `/etc/systemd/system/<unit>.service.d/99-docker-cutover.conf` containing `ConditionPathExists=/etc/webprofile/LEGACY_STACK_ENABLED` (the file does not exist, so the units cannot start — this prevents two backends from sharing data). Their data under `/var/www/WebProfileIFA/backend` is frozen at the moment of the switch to Docker; anything written since then lives only in the Docker volumes.

```bash
sudo docker compose --project-directory /opt/webprofile-docker down        # keeps the volumes
sudo rm /etc/systemd/system/webprofile-{backend,frontend}.service.d/99-docker-cutover.conf
sudo systemctl daemon-reload
sudo systemctl enable --now webprofile-backend webprofile-frontend
```

## Legacy: systemd flow (superseded)

Before the move to Docker, the site ran the backend (`127.0.0.1:3000`) and frontend (`127.0.0.1:3001`) as systemd services built on the server by `deploy/deploy-production.sh`, with environment files in `/etc/webprofile/` and sources under `/var/www/WebProfileIFA/{backend,frontend-source}`. **Do not use it to ship changes anymore:** it pulls and builds in the old checkouts and then fails at the service-start check, because the units are guarded. The unit templates remain in [`systemd/`](systemd) and the script in [`deploy-production.sh`](deploy-production.sh) for reference and for the rollback above.
