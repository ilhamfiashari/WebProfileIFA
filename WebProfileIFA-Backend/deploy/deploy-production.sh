#!/usr/bin/env bash

set -Eeuo pipefail

APP_ROOT="${APP_ROOT:-/var/www/WebProfileIFA}"
APP_USER="${APP_USER:-${SUDO_USER:-webprofile}}"
# The group both systemd services actually run as (see deploy/systemd/*).
# APP_USER only needs to own/build the checked-out sources — it does not
# have to be the same account the service runs as, and for the frontend it
# usually isn't (frontend-source is deployed as a personal login account
# with git access; webprofile-frontend.service runs as "webprofile").
APP_GROUP="${APP_GROUP:-webprofile}"
DEPLOY_BRANCH="${DEPLOY_BRANCH:-main}"

BACKEND_SOURCE_DIR="${BACKEND_SOURCE_DIR:-${APP_ROOT}/backend}"
FRONTEND_SOURCE_DIR="${FRONTEND_SOURCE_DIR:-${APP_ROOT}/frontend-source}"
FRONTEND_RUNTIME_DIR="${FRONTEND_RUNTIME_DIR:-${APP_ROOT}/frontend-standalone}"
BACKEND_ENV_FILE="${BACKEND_ENV_FILE:-/etc/webprofile/backend.env}"

BACKEND_SERVICE="${BACKEND_SERVICE:-webprofile-backend}"
FRONTEND_SERVICE="${FRONTEND_SERVICE:-webprofile-frontend}"
SITE_URL="${SITE_URL:-https://ilhamfirmanashari.my.id}"

BACKEND_HEALTH_URL="${BACKEND_HEALTH_URL:-http://127.0.0.1:3000/api}"
FRONTEND_HEALTH_URL="${FRONTEND_HEALTH_URL:-http://127.0.0.1:3001}"

STAGED_FRONTEND_DIR=""

log() {
  printf '\n[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

fail() {
  printf '\nDeploy failed: %s\n' "$*" >&2
  exit 1
}

cleanup() {
  if [[ -n "${STAGED_FRONTEND_DIR}" && -d "${STAGED_FRONTEND_DIR}" ]]; then
    rm -rf -- "${STAGED_FRONTEND_DIR}"
  fi
}

trap cleanup EXIT

require_command() {
  command -v "$1" >/dev/null 2>&1 || fail "Required command not found: $1"
}

validate_managed_path() {
  local target_path="$1"

  [[ -n "${target_path}" ]] || fail "Managed path must not be empty"
  [[ "${target_path}" != "/" ]] || fail "Refusing to use / as a managed path"
  [[ "${target_path}" != "${APP_ROOT}" ]] || fail "Managed path must be below APP_ROOT"
  [[ "${target_path}" == "${APP_ROOT}/"* ]] ||
    fail "Managed path must be inside ${APP_ROOT}: ${target_path}"
}

run_as_app() {
  sudo -H -u "${APP_USER}" -- "$@"
}

run_in_directory() {
  local working_directory="$1"
  shift

  (
    cd "${working_directory}"
    run_as_app "$@"
  )
}

install_dependencies() {
  local working_directory="$1"

  run_in_directory "${working_directory}" env NODE_OPTIONS="--dns-result-order=ipv4first" npm ci \
    --maxsockets=3 \
    --fetch-retries=5 \
    --fetch-retry-mintimeout=20000 \
    --fetch-retry-maxtimeout=120000 \
    --fetch-timeout=600000 \
    --prefer-offline \
    --no-audit \
    --no-fund \
    --progress=false
}

wait_for_url() {
  local url="$1"
  local label="$2"

  if ! curl --fail --silent --show-error \
    --retry 15 \
    --retry-all-errors \
    --retry-delay 1 \
    --max-time 5 \
    "${url}" >/dev/null; then
    systemctl status "${label}" --no-pager || true
    return 1
  fi
}

deploy_backend() {
  log "Updating backend source"
  run_as_app git -C "${BACKEND_SOURCE_DIR}" pull --ff-only origin "${DEPLOY_BRANCH}"

  log "Installing backend dependencies"
  install_dependencies "${BACKEND_SOURCE_DIR}"

  log "Generating Prisma client and building backend"
  # Same IPv6-route problem install_dependencies already works around for
  # npm: this host has no working IPv6 route, and prisma generate's own
  # engine-binary download otherwise races IPv6 first and hangs even though
  # curl (which defaults to IPv4 here) reaches the same host fine.
  run_in_directory "${BACKEND_SOURCE_DIR}" env NODE_OPTIONS="--dns-result-order=ipv4first" \
    ./node_modules/.bin/prisma generate
  run_in_directory "${BACKEND_SOURCE_DIR}" npm run build

  log "Applying database migrations"
  [[ -f "${BACKEND_ENV_FILE}" ]] || fail "Backend environment file not found: ${BACKEND_ENV_FILE}"

  # The production EnvironmentFile uses simple KEY=value entries and is owned
  # by root. Only DATABASE_URL is forwarded to the Prisma migration command.
  # shellcheck disable=SC1090
  unset DATABASE_URL
  source "${BACKEND_ENV_FILE}"
  [[ -n "${DATABASE_URL:-}" ]] || fail "DATABASE_URL is missing from ${BACKEND_ENV_FILE}"

  (
    cd "${BACKEND_SOURCE_DIR}"
    sudo -H -u "${APP_USER}" -- env DATABASE_URL="${DATABASE_URL}" \
      NODE_OPTIONS="--dns-result-order=ipv4first" \
      ./node_modules/.bin/prisma migrate deploy
  )

  log "Restarting backend service"
  systemctl restart "${BACKEND_SERVICE}"
  systemctl is-active --quiet "${BACKEND_SERVICE}" ||
    fail "${BACKEND_SERVICE} did not start successfully"
  wait_for_url "${BACKEND_HEALTH_URL}" "${BACKEND_SERVICE}" ||
    fail "Backend health-check failed: ${BACKEND_HEALTH_URL}"

  # Stopping a required backend service can also stop the frontend. Bring it
  # back automatically for backend-only deployments.
  if systemctl cat "${FRONTEND_SERVICE}" >/dev/null 2>&1 &&
    ! systemctl is-active --quiet "${FRONTEND_SERVICE}"; then
    log "Starting frontend service after backend restart"
    systemctl start "${FRONTEND_SERVICE}"
    wait_for_url "${FRONTEND_HEALTH_URL}" "${FRONTEND_SERVICE}" ||
      fail "Frontend health-check failed after backend restart"
  fi
}

build_frontend() {
  log "Updating frontend source"
  run_as_app git -C "${FRONTEND_SOURCE_DIR}" pull --ff-only origin "${DEPLOY_BRANCH}"

  log "Installing frontend dependencies"
  install_dependencies "${FRONTEND_SOURCE_DIR}"

  log "Building frontend standalone artifact"
  (
    cd "${FRONTEND_SOURCE_DIR}"
    sudo -H -u "${APP_USER}" -- env \
      NODE_OPTIONS="--dns-result-order=ipv4first --max-old-space-size=1536" \
      NEXT_PUBLIC_SITE_URL="${SITE_URL}" \
      npm run build
  )

  [[ -f "${FRONTEND_SOURCE_DIR}/.next/standalone/server.js" ]] ||
    fail "Frontend standalone server.js was not generated"

  STAGED_FRONTEND_DIR="$(mktemp -d "${APP_ROOT}/.frontend-standalone.XXXXXX")"
  mkdir -p "${STAGED_FRONTEND_DIR}/.next/static" "${STAGED_FRONTEND_DIR}/public"

  rsync -a "${FRONTEND_SOURCE_DIR}/.next/standalone/" "${STAGED_FRONTEND_DIR}/"
  rsync -a "${FRONTEND_SOURCE_DIR}/.next/static/" "${STAGED_FRONTEND_DIR}/.next/static/"
  rsync -a "${FRONTEND_SOURCE_DIR}/public/" "${STAGED_FRONTEND_DIR}/public/"
  # Owned by APP_USER (who built it) but group-owned by APP_GROUP with
  # group-write, since webprofile-frontend.service runs as a different
  # account (APP_GROUP) that still needs to write its own runtime state —
  # e.g. the Next.js image-optimization cache under .next/cache — into
  # this directory. Directories get the setgid bit so anything created
  # under them at runtime keeps that group too.
  chown -R "${APP_USER}:${APP_GROUP}" "${STAGED_FRONTEND_DIR}"
  chmod -R g+w "${STAGED_FRONTEND_DIR}"
  find "${STAGED_FRONTEND_DIR}" -type d -exec chmod g+s {} +
}

activate_frontend() {
  local previous_runtime_dir="${FRONTEND_RUNTIME_DIR}.previous"

  validate_managed_path "${previous_runtime_dir}"

  log "Activating frontend artifact"
  systemctl stop "${FRONTEND_SERVICE}"

  if [[ -e "${previous_runtime_dir}" ]]; then
    rm -rf -- "${previous_runtime_dir}"
  fi

  if [[ -d "${FRONTEND_RUNTIME_DIR}" ]]; then
    mv "${FRONTEND_RUNTIME_DIR}" "${previous_runtime_dir}"
  fi

  mv "${STAGED_FRONTEND_DIR}" "${FRONTEND_RUNTIME_DIR}"
  STAGED_FRONTEND_DIR=""

  if systemctl start "${FRONTEND_SERVICE}" &&
    systemctl is-active --quiet "${FRONTEND_SERVICE}" &&
    wait_for_url "${FRONTEND_HEALTH_URL}" "${FRONTEND_SERVICE}"; then
    log "Frontend health-check passed"
    return
  fi

  log "Frontend activation failed; restoring previous artifact"
  systemctl stop "${FRONTEND_SERVICE}" || true

  if [[ -d "${FRONTEND_RUNTIME_DIR}" ]]; then
    rm -rf -- "${FRONTEND_RUNTIME_DIR}"
  fi

  if [[ -d "${previous_runtime_dir}" ]]; then
    mv "${previous_runtime_dir}" "${FRONTEND_RUNTIME_DIR}"
    systemctl start "${FRONTEND_SERVICE}"
  fi

  fail "Frontend deployment was rolled back"
}

main() {
  local deploy_target="${1:-all}"

  [[ "${EUID}" -eq 0 ]] || fail "Run this script with sudo or as root"

  case "${deploy_target}" in
    all | backend | frontend) ;;
    *) fail "Unknown target '${deploy_target}'. Use: all, backend, or frontend" ;;
  esac

  require_command curl
  require_command git
  require_command mktemp
  require_command npm
  require_command npx
  require_command rsync
  require_command sudo
  require_command systemctl

  id "${APP_USER}" >/dev/null 2>&1 || fail "Application user does not exist: ${APP_USER}"

  if [[ "${deploy_target}" == "all" || "${deploy_target}" == "backend" ]]; then
    validate_managed_path "${BACKEND_SOURCE_DIR}"
    [[ -d "${BACKEND_SOURCE_DIR}/.git" ]] || fail "Backend Git repository not found"
    systemctl cat "${BACKEND_SERVICE}" >/dev/null 2>&1 ||
      fail "Systemd service not installed: ${BACKEND_SERVICE}"
  fi

  if [[ "${deploy_target}" == "all" || "${deploy_target}" == "frontend" ]]; then
    validate_managed_path "${FRONTEND_SOURCE_DIR}"
    validate_managed_path "${FRONTEND_RUNTIME_DIR}"
    [[ -d "${FRONTEND_SOURCE_DIR}/.git" ]] || fail "Frontend Git repository not found"
    systemctl cat "${FRONTEND_SERVICE}" >/dev/null 2>&1 ||
      fail "Systemd service not installed: ${FRONTEND_SERVICE}"
  fi

  if [[ "${deploy_target}" == "all" || "${deploy_target}" == "backend" ]]; then
    deploy_backend
  fi

  if [[ "${deploy_target}" == "all" || "${deploy_target}" == "frontend" ]]; then
    build_frontend
    activate_frontend
  fi

  log "${deploy_target^} deployment completed successfully"
  if [[ "${deploy_target}" != "frontend" ]]; then
    printf 'Backend:  %s\n' "$(run_as_app git -C "${BACKEND_SOURCE_DIR}" rev-parse --short HEAD)"
  fi
  if [[ "${deploy_target}" != "backend" ]]; then
    printf 'Frontend: %s\n' "$(run_as_app git -C "${FRONTEND_SOURCE_DIR}" rev-parse --short HEAD)"
  fi
  printf 'Website:  %s\n' "${SITE_URL}"
}

main "$@"
