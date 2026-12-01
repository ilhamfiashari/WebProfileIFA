# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_SITE_URL=https://ilhamfirmanashari.my.id
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_OPTIONS=--max-old-space-size=3072
RUN npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3001 \
    NODE_OPTIONS=--dns-result-order=ipv4first
# hadolint ignore=DL3005
RUN apt-get update \
  && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends tini \
  && rm -rf /var/lib/apt/lists/*
# npm is only needed by the build stages; drop it from the shipped image (it
# bundles dependencies that Trivy flags and nothing here runs npm/npx).
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/materials ./materials
# Next writes its image-optimization cache here at runtime; this is the only
# path besides /tmp that needs to be writable.
RUN mkdir -p .next/cache && chown -R node:node .next/cache
USER node
EXPOSE 3001
ENTRYPOINT ["tini", "--"]
CMD ["node", "server.js"]
