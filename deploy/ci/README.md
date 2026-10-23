# CI/CD

Both repos run **CI** on every push/PR (typecheck + build, plus backend tests that
are reported but not blocking — see `.github/workflows/ci.yml`). A push to `main`
in either repo **deploys to production** through
`.github/workflows/deploy.yml` in this repo:

```
frontend push to main ──(CI green)──► repository_dispatch ─┐
backend  push to main ─────────────────────────────────────┤
"Run workflow" button ─────────────────────────────────────┤
                                                           ▼
        build BOTH images on amd64 → docker save → resumable upload
        → ghdeploy SSH gate → server-apply.sh (DB snapshot, health check,
          smoke test, automatic rollback) → DEPLOY_OK
```

The image tag is `<backend sha>-<frontend sha>`, same as the manual
`deploy/docker/deploy-server.sh`, which still works as a fallback.

## One-time setup

Server side is already installed by `install-server-gate.sh` (user `ghdeploy`,
forced command `webprofile-ci-gate`, one ed25519 key, sudoers entry for
`webprofile-ci-root` only). GitHub side:

1. **Backend repo → Settings → Secrets and variables → Actions**
   - secret `DEPLOY_SSH_KEY` = contents of the private key (`pbcopy < ~/.ssh/webprofile_ci_deploy`)
   - secret `CROSS_REPO_TOKEN` = fine-grained PAT, see 3
2. **Frontend repo → same page** — secret `CROSS_REPO_TOKEN` (same token)
3. Create the PAT (GitHub → Settings → Developer settings → Fine-grained tokens):
   repository access = *both* `WebProfileIFA-Backend` and `WebProfileIFA-Frontend`,
   permissions: **Contents: Read and write** (read = checkout of the frontend,
   write = `repository_dispatch` to the backend), Metadata: read. Set an expiry
   and calendar it: when it expires, deploys fail with a clear error.
4. **Backend repo → Settings → Environments → New "production"** (optionally add
   yourself as a required reviewer to approve each deploy).
5. Turn it on: **both repos → Variables → `CD_ENABLED` = `true`**. Until then the
   deploy jobs are skipped.
6. Delete the local private key once the secret is saved: `rm ~/.ssh/webprofile_ci_deploy*`.

## Things to know

- **After changing `deploy/docker/server-apply.sh`**, re-install it on the server
  (`sudo bash install-server-gate.sh '<public key>'` from this directory, public key
  in `~/.ssh/webprofile_ci_deploy.pub` or the server's
  `/home/ghdeploy/.ssh/authorized_keys`). Deploys refuse to run while the server's
  copy differs from the repo's, so the vetted script is always the one that runs.
- The CI key can only run: `size|reset|append|sha <tag>`, `script-sha`, and
  `apply <tag> <sha256>`. No shell, no forwarding.
- Rotate the key: generate a new pair, re-run the installer with the new public key,
  replace the `DEPLOY_SSH_KEY` secret.
- Rollback by hand: `deploy/docker` README (compose `IMAGE_TAG` in
  `/opt/webprofile-docker/.env`), or re-run an older workflow run.
