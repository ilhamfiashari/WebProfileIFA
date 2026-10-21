#!/bin/sh
set -eu

# Apply pending migrations, then start. A failed migration stops the container
# instead of serving traffic against a half-migrated database.
node_modules/.bin/prisma migrate deploy

exec node dist/src/main.js
