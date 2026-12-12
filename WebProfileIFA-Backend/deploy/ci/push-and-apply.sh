#!/usr/bin/env bash
# CI client: upload a docker-save tarball to the server through the restricted
# `ghdeploy` gate (resumable, checksum-verified), then switch the stack to it.
# server-apply.sh rolls back by itself when the new release is unhealthy.
#
#   SSH_KEY=~/.ssh/key ./push-and-apply.sh dist-images/webprofileifa-<tag>.tar.gz <tag>
#
# Env: SSH_KEY (required), SERVER (default ghdeploy@ilhamfirmanashari.my.id),
#      SSH_EXTRA (extra ssh options, e.g. -o UserKnownHostsFile=...)
set -Eeuo pipefail

TARBALL="${1:?tarball}"; TAG="${2:?image tag}"
SERVER="${SERVER:-ghdeploy@ilhamfirmanashari.my.id}"
SSH_KEY="${SSH_KEY:?path to the private key}"
# shellcheck disable=SC2206
SSH=(ssh -i "$SSH_KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=30 \
     -o ServerAliveInterval=15 -o ServerAliveCountMax=4 ${SSH_EXTRA:-})
log() { printf '\n== %s\n' "$*"; }

sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
fsize() { stat -c%s "$1" 2>/dev/null || stat -f%z "$1"; }
# The server prints a login banner before the gate runs; the answer is the last line.
remote() { "${SSH[@]}" "$SERVER" "$@" | tail -1; }

HERE="$(cd "$(dirname "$0")" && pwd)"
log "checking that the server's installed server-apply.sh is the one in this commit"
want="$(sha256 "$HERE/../docker/server-apply.sh")"; have="$(remote script-sha)"
[[ "$want" == "$have" ]] || {
  echo "server-apply.sh on the server differs (server=$have repo=$want)." >&2
  echo "Re-run deploy/ci/install-server-gate.sh on the server, then deploy again." >&2
  exit 1
}

total="$(fsize "$TARBALL")"; local_sha="$(sha256 "$TARBALL")"
log "uploading $(( total / 1048576 )) MiB (resumable)"
for attempt in $(seq 1 30); do
  have="$(remote "size $TAG" || echo 0)"; have="${have//[^0-9]/}"; have="${have:-0}"
  if (( have == total )); then break; fi
  if (( have > total )); then remote "reset $TAG" >/dev/null || true; continue; fi
  echo "attempt $attempt: $have / $total bytes on the server"
  tail -c +$(( have + 1 )) "$TARBALL" | "${SSH[@]}" "$SERVER" "append $TAG" >/dev/null || true
  sleep 2
done
[[ "$(remote "sha $TAG")" == "$local_sha" ]] || { echo "upload checksum mismatch" >&2; remote "reset $TAG" >/dev/null || true; exit 1; }
echo "upload complete, checksum match"

log "switching the stack"
OUT="$(mktemp)"; trap 'rm -f "$OUT"' EXIT
"${SSH[@]}" "$SERVER" "apply $TAG $local_sha" 2>&1 | tee "$OUT" || true
grep -q '^DEPLOY_OK' "$OUT" || { echo "server did not report DEPLOY_OK - treat this deploy as NOT done" >&2; exit 1; }
