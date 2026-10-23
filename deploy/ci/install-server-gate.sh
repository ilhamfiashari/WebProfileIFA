#!/usr/bin/env bash
# One-time (and after any change to server-apply.sh / the gate scripts) install
# of the CI deploy gate on the server. Run as root from this directory's parent:
#
#   sudo bash install-server-gate.sh 'ssh-ed25519 AAAA... github-actions-deploy'
#
# Creates the unprivileged user `ghdeploy`, whose only SSH key can run the verbs
# in server/webprofile-ci-gate - nothing else, no shell, no forwarding.
set -Eeuo pipefail
cd "$(dirname "$0")"

PUBKEY="${1:?usage: install-server-gate.sh '<ssh public key line>'}"
[[ "$PUBKEY" == ssh-ed25519\ * ]] || { echo "expected an ssh-ed25519 public key" >&2; exit 2; }

id ghdeploy >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/ghdeploy --shell /bin/bash ghdeploy
install -d -m 700 -o ghdeploy -g ghdeploy /home/ghdeploy/.ssh
install -d -m 750 -o ghdeploy -g ghdeploy /var/lib/webprofile-ci /var/lib/webprofile-ci/incoming
install -d -m 755 -o root -g root /usr/local/lib/webprofile-ci

install -m 755 -o root -g root server/webprofile-ci-gate /usr/local/sbin/webprofile-ci-gate
install -m 755 -o root -g root server/webprofile-ci-root /usr/local/sbin/webprofile-ci-root
install -m 755 -o root -g root ../docker/server-apply.sh /usr/local/lib/webprofile-ci/server-apply.sh

OPTS='command="/usr/local/sbin/webprofile-ci-gate",restrict'
printf '%s %s\n' "$OPTS" "$PUBKEY" > /home/ghdeploy/.ssh/authorized_keys
chown ghdeploy:ghdeploy /home/ghdeploy/.ssh/authorized_keys
chmod 600 /home/ghdeploy/.ssh/authorized_keys
command -v restorecon >/dev/null && restorecon -R /home/ghdeploy /usr/local/sbin /usr/local/lib/webprofile-ci || true

SUDOERS=/etc/sudoers.d/webprofile-ci
printf 'ghdeploy ALL=(root) NOPASSWD: /usr/local/sbin/webprofile-ci-root *\n' > "$SUDOERS.tmp"
chmod 440 "$SUDOERS.tmp"
visudo -cf "$SUDOERS.tmp" >/dev/null
mv "$SUDOERS.tmp" "$SUDOERS"

echo "installed. server-apply.sh sha256: $(sha256sum /usr/local/lib/webprofile-ci/server-apply.sh | cut -d' ' -f1)"
