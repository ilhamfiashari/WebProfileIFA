#!/usr/bin/env bash
# Ship the current, pushed commits of both repos to the production server.
#
#   ./deploy-server.sh            # build amd64 images, upload, switch, check, roll back on failure
#   ./deploy-server.sh -y         # no confirmation prompt
#   ./deploy-server.sh --dry-run  # show what would happen, change nothing
#
# Env overrides: SERVER, REMOTE_DIR, SITE_URL, SMOKE_URL, FRONTEND_CONTEXT, PRUNE
set -Eeuo pipefail

cd "$(dirname "$0")"
BACKEND_CONTEXT="$(cd ../.. && pwd)"
FRONTEND_CONTEXT="${FRONTEND_CONTEXT:-$(cd ../../../WebProfileIFA-FrontEnd && pwd)}"
SERVER="${SERVER:-MyWebApp@ilhamfirmanashari.my.id}"
REMOTE_DIR="${REMOTE_DIR:-/opt/webprofile-docker}"
SITE_URL="${SITE_URL:-https://ilhamfirmanashari.my.id}"
SMOKE_URL="${SMOKE_URL-$SITE_URL}"
OUT_DIR="${OUT_DIR:-dist-images}"
ASSUME_YES=0; DRY=0
for a in "$@"; do case "$a" in -y|--yes) ASSUME_YES=1;; --dry-run) DRY=1;; *) echo "unknown option: $a" >&2; exit 2;; esac; done

say() { printf '\n== %s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

say "Checking both repos are clean and pushed (the image tag is the commit hashes)"
for repo in "$BACKEND_CONTEXT" "$FRONTEND_CONTEXT"; do
  name="$(basename "$repo")"
  [[ -z "$(git -C "$repo" status --porcelain --untracked-files=no)" ]] || die "$name has uncommitted changes - commit them first"
  git -C "$repo" fetch -q origin main
  [[ "$(git -C "$repo" rev-parse HEAD)" == "$(git -C "$repo" rev-parse origin/main)" ]] || die "$name: HEAD is not the same as origin/main - push (or pull) first"
  printf '   %-22s %s\n' "$name" "$(git -C "$repo" log -1 --format='%h %s' | cut -c1-70)"
done
TAG="$(git -C "$BACKEND_CONTEXT" rev-parse --short HEAD)-$(git -C "$FRONTEND_CONTEXT" rev-parse --short HEAD)"
TARBALL="$OUT_DIR/webprofileifa-$TAG.tar.gz"

say "Plan"
printf '   tag        : %s\n   server     : %s\n   stack dir  : %s\n   smoke url  : %s\n   site url   : %s (baked into the frontend)\n' "$TAG" "$SERVER" "$REMOTE_DIR" "${SMOKE_URL:-<none>}" "$SITE_URL"
if [[ "$DRY" == 1 ]]; then echo "(dry run: nothing built, uploaded or changed)"; exit 0; fi
if [[ "$ASSUME_YES" != 1 ]]; then read -r -p "Deploy $TAG to $SERVER? [y/N] " ok; [[ "$ok" == y || "$ok" == Y ]] || die "aborted"; fi

if [[ -f "$TARBALL" ]]; then say "Reusing existing $TARBALL"
else say "Building linux/amd64 images"; IMAGE_TAG="$TAG" SITE_URL="$SITE_URL" ./build-images.sh; fi

say "Uploading $(du -h "$TARBALL" | cut -f1) and verifying the checksum"
LOCAL_SHA="$(shasum -a 256 "$TARBALL" | cut -d' ' -f1)"
REMOTE_TAR="/tmp/webprofileifa-$TAG.tar.gz"
scp -q "$TARBALL" "$SERVER:$REMOTE_TAR"
ssh "$SERVER" "REMOTE=\$(sha256sum '$REMOTE_TAR' | cut -d' ' -f1); [ \"\$REMOTE\" = '$LOCAL_SHA' ] || { echo 'checksum MISMATCH'; rm -f '$REMOTE_TAR'; exit 1; }; echo 'checksum match'; gunzip -c '$REMOTE_TAR' | sudo docker load | tail -2; rm -f '$REMOTE_TAR'"

say "Switching the stack on the server"
LOG="$(mktemp)"
trap 'rm -f "$LOG"' EXIT
ssh "$SERVER" "sudo PRUNE='${PRUNE:-1}' bash -s -- '$REMOTE_DIR' '$TAG' '$SMOKE_URL'" < server-apply.sh | tee "$LOG"
# Success means the server script reached its last line - never trust a bare exit code.
grep -q '^DEPLOY_OK' "$LOG" || die "the server script did not report DEPLOY_OK - treat this deploy as NOT done"
say "Done: $TAG is live on $SERVER"
