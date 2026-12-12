#!/usr/bin/env bash
# Install the static fallback in the host Nginx site without replacing its other settings.
set -Eeuo pipefail

(( EUID == 0 )) || { echo "Run the installer with sudo." >&2; exit 1; }
HERE="$(cd "$(dirname "$0")" && pwd)"
SITE=/etc/nginx/conf.d/webprofile.conf
ERRORS=/etc/nginx/webprofile-errors
FORMAT_INCLUDE="include $ERRORS/format.conf;"
SERVER_INCLUDE="    include $ERRORS/server.conf;"

candidate="$(mktemp "$SITE.candidate.XXXXXX")"
trap 'rm -f "$candidate"' EXIT
if grep -Fxq "$FORMAT_INCLUDE" "$SITE" && grep -Fxq "$SERVER_INCLUDE" "$SITE"; then
  cat "$SITE" > "$candidate"
elif grep -Fq "$ERRORS/" "$SITE"; then
  echo "The site file contains a partial error-page setup. Review it before running the installer." >&2
  exit 1
else
  awk -v format="$FORMAT_INCLUDE" -v server="$SERVER_INCLUDE" '
    BEGIN { print format "\n" }
    { print }
    /^[[:blank:]]*limit_req_status[[:blank:]]+429;[[:blank:]]*$/ { print server; inserted++ }
    END { if (inserted != 1) exit 1 }
  ' "$SITE" > "$candidate"
fi

backup="$(mktemp "$SITE.backup.XXXXXX")"
cp -p "$SITE" "$backup"
install -d -m 755 "$ERRORS"
for name in format.conf server.conf page.html page.json logo.webp; do
  install -m 644 "$HERE/errors/$name" "$ERRORS/$name"
done
install -m 644 "$candidate" "$SITE"
restore_labels() {
  if command -v restorecon >/dev/null; then restorecon -R "$ERRORS" "$SITE"; fi
}

if restore_labels && nginx -t && systemctl reload nginx; then
  printf 'Installed Nginx error pages. Site configuration backup: %s\n' "$backup"
else
  cp -p "$backup" "$SITE"
  nginx -t && systemctl reload nginx
  exit 1
fi
