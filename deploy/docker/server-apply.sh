#!/usr/bin/env bash
# Runs ON THE SERVER as root; deploy-server.sh feeds it over ssh:
#   ssh host 'sudo bash -s -- <compose-dir> <image-tag> [smoke-url]' < server-apply.sh
#
# Switches the running stack to an already-loaded image tag, checks it, and
# rolls back to the previous tag if anything is wrong.
set -Eeuo pipefail

# The whole script lives in one function so bash has parsed all of it before it
# runs, and stdin is detached: `ssh ... bash -s < file` feeds this very file on
# stdin, and any command that reads stdin (docker exec, ...) would otherwise
# swallow the rest of the script and exit 0 half-way.
main() {
exec </dev/null

DIR="${1:?compose directory}"; NEW="${2:?image tag}"; SMOKE_URL="${3:-}"
PRUNE="${PRUNE:-1}"
C=(docker compose --project-directory "$DIR")
TS="$(date +%Y%m%d-%H%M%S)"
log() { printf '\n[%s] %s\n' "$(date '+%H:%M:%S')" "$*"; }
fail() { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

[[ -f "$DIR/.env" ]] || fail "$DIR/.env not found"
for s in backend frontend; do
  docker image inspect "webprofileifa-$s:$NEW" >/dev/null 2>&1 || fail "image webprofileifa-$s:$NEW is not loaded on this server"
done
PREV="$(grep '^IMAGE_TAG=' "$DIR/.env" | cut -d= -f2)"
PORT="$(grep '^FRONTEND_PORT=' "$DIR/.env" | cut -d= -f2 || true)"; PORT="${PORT:-3001}"
[[ -n "$PREV" ]] || fail "IMAGE_TAG missing in $DIR/.env"

set_tag() {
  local tmp; tmp="$(mktemp "$DIR/.env.XXXXXX")"
  sed "s/^IMAGE_TAG=.*/IMAGE_TAG=$1/" "$DIR/.env" > "$tmp"
  chmod --reference="$DIR/.env" "$tmp"; chown --reference="$DIR/.env" "$tmp"
  mv "$tmp" "$DIR/.env"
}

wait_healthy() {
  local i b f
  for i in $(seq 1 80); do
    b="$(docker inspect -f '{{.State.Health.Status}}' "$("${C[@]}" ps -q backend)" 2>/dev/null || echo none)"
    f="$(docker inspect -f '{{.State.Health.Status}}' "$("${C[@]}" ps -q frontend)" 2>/dev/null || echo none)"
    [[ "$b" == healthy && "$f" == healthy ]] && return 0
    # Docker already gave up on one of them - no point waiting out the timeout.
    [[ "$b" == unhealthy || "$f" == unhealthy ]] && break
    sleep 3
  done
  echo "health after timeout: backend=$b frontend=$f" >&2
  return 1
}

smoke() {
  curl -fsS -o /dev/null --max-time 10 "http://127.0.0.1:$PORT/robots.txt"
  if [[ -n "$SMOKE_URL" ]]; then curl -fsS -o /dev/null --max-time 15 "$SMOKE_URL/login-admin-ifa"; fi
}

SWITCHED=0
rollback() {
  trap - ERR
  printf '\n!!! DEPLOY FAILED (near line %s)\n' "$1" >&2
  if [[ "$SWITCHED" == 1 && "$PREV" != "$NEW" ]]; then
    log "rolling back to $PREV"
    set_tag "$PREV"
    "${C[@]}" up -d --no-build 2>&1 | grep -E 'Started|Recreated|Error' || true
    if wait_healthy && smoke; then
      log "ROLLBACK OK: running $PREV again"
    else
      printf '!!! ROLLBACK ALSO FAILED - intervene manually (stack dir: %s)\n' "$DIR" >&2
    fi
    if [[ "${MIGRATED:-0}" -gt 0 ]]; then
      printf '!!! NOTE: the failed release applied %s database migration(s) before failing.\n    The pre-deploy snapshot is in the db volume as pre-deploy-%s.db; restore it only if %s cannot run.\n' "$MIGRATED" "$TS" "$PREV" >&2
    fi
  fi
  exit 1
}
trap 'rollback $LINENO' ERR

log "current tag: $PREV  ->  new tag: $NEW  (frontend port $PORT)"

if [[ -n "$("${C[@]}" ps -q backend 2>/dev/null)" ]]; then
  log "consistent pre-deploy snapshot of the database (kept next to the db, last 5)"
  "${C[@]}" exec -T backend node -e "
    const { PrismaClient } = require('@prisma/client');
    (async () => { const p = new PrismaClient();
      await p.\$executeRawUnsafe('VACUUM INTO ?', '/app/prisma/data/pre-deploy-$TS.db');
      await p.\$disconnect(); })().catch(e => { console.error(e.message); process.exit(1); });"
  "${C[@]}" exec -T backend sh -c 'ls -1t /app/prisma/data/pre-deploy-*.db 2>/dev/null | tail -n +6 | xargs -r rm -f'
else
  log "backend is not running - skipping the snapshot"
fi

START="$(date -u +%Y-%m-%dT%H:%M:%S)"
set_tag "$NEW"; SWITCHED=1
log "starting the new containers"
# `up` itself fails fast when a container cannot start or is unhealthy early; a
# pipe into grep would hide that exit code, so capture it explicitly.
if ! UP_OUT="$("${C[@]}" up -d --no-build 2>&1)"; then
  printf '%s\n' "$UP_OUT" | tail -8
  false
fi
printf '%s\n' "$UP_OUT" | grep -E 'Started|Recreated|Error' || true
log "waiting for both containers to become healthy"
wait_healthy
MIGRATED="$(docker logs --since "$START" "$("${C[@]}" ps -q backend)" 2>&1 | grep -c 'have been applied' || true)"
log "smoke test (port $PORT${SMOKE_URL:+, $SMOKE_URL})"
smoke
trap - ERR

if [[ "$PRUNE" == 1 ]]; then
  log "removing old image tags (never one that any container still references)"
  IN_USE="$(docker ps -a --format '{{.Image}}')"
  for s in backend frontend; do
    # `grep -v` exits 1 when nothing is left to remove; that is the normal case
    # right after a first switch, so it must not abort the script under set -e.
    { docker images --format '{{.Tag}}' "webprofileifa-$s" | grep -v -x -e "$NEW" -e "$PREV" -e '<none>' || true; } | while read -r t; do
      grep -qx "webprofileifa-$s:$t" <<<"$IN_USE" && continue
      docker rmi "webprofileifa-$s:$t" >/dev/null 2>&1 && echo "  removed webprofileifa-$s:$t" || true
    done
  done
  docker image prune -f >/dev/null 2>&1 || true
fi

printf '\nDEPLOY_OK  tag=%s  previous=%s  migrations_applied=%s\n' "$NEW" "$PREV" "$MIGRATED"
}
main "$@"
