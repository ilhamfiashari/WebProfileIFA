# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
# Same IPv4-first workaround the production deploy script uses: this stack's
# hosts have flaky IPv6 routes, and Node's happy-eyeballs otherwise hangs.
ENV NODE_OPTIONS=--dns-result-order=ipv4first
# hadolint ignore=DL3005
RUN apt-get update \
  && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends openssl ca-certificates tini \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx prisma generate && npm run build

FROM base AS runtime
ENV NODE_ENV=production \
    HOME=/tmp
# npm is only needed by the build stages; drop it from the shipped image (it
# bundles dependencies that Trivy flags and nothing here runs npm/npx).
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
# Full node_modules on purpose: `prisma migrate deploy` (a devDependency) runs
# at startup. One-off scripts run compiled: `node dist/scripts/seed-admin.js`.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json prisma.config.ts ./
COPY prisma ./prisma
COPY assets ./assets
COPY deploy/docker/entrypoint.sh /usr/local/bin/entrypoint.sh
# Writable state lives only in these three paths (mounted as volumes). They
# are created and owned here so a fresh named volume inherits `node` ownership.
RUN chmod +x /usr/local/bin/entrypoint.sh \
  && mkdir -p prisma/data uploads backups \
  && chown -R node:node prisma/data uploads backups
USER node
EXPOSE 3000
ENTRYPOINT ["tini", "--", "entrypoint.sh"]
