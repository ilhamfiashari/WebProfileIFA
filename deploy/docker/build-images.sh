#!/usr/bin/env bash
# Build linux/amd64 images (the VPS is x86_64) on this machine and bundle them
# into one tarball, so the server never has to run `npm ci` / `next build`
# itself (its 2 GB of RAM is not enough to do that reliably).
#
#   SITE_URL=https://example.com ./build-images.sh
#   scp dist-images/webprofileifa-<tag>.tar.gz server:/tmp/
#   # on the server:  gunzip -c /tmp/webprofileifa-<tag>.tar.gz | docker load
set -Eeuo pipefail

cd "$(dirname "$0")"
BACKEND_CONTEXT="$(cd ../.. && pwd)"
FRONTEND_CONTEXT="${FRONTEND_CONTEXT:-$(cd ../../../WebProfileIFA-FrontEnd && pwd)}"
SITE_URL="${SITE_URL:?Set SITE_URL to the public URL, e.g. https://example.com}"
PLATFORM="${PLATFORM:-linux/amd64}"
TAG="${IMAGE_TAG:-$(git -C "$BACKEND_CONTEXT" rev-parse --short HEAD)-$(git -C "$FRONTEND_CONTEXT" rev-parse --short HEAD)}"
OUT_DIR="${OUT_DIR:-dist-images}"

mkdir -p "$OUT_DIR"

docker buildx build --platform "$PLATFORM" --load \
  -t "webprofileifa-backend:$TAG" "$BACKEND_CONTEXT"

docker buildx build --platform "$PLATFORM" --load \
  --build-arg "NEXT_PUBLIC_SITE_URL=$SITE_URL" \
  -t "webprofileifa-frontend:$TAG" "$FRONTEND_CONTEXT"

TARBALL="$OUT_DIR/webprofileifa-$TAG.tar.gz"
docker save "webprofileifa-backend:$TAG" "webprofileifa-frontend:$TAG" | gzip > "$TARBALL"

echo
echo "Built $PLATFORM images tagged $TAG"
echo "Tarball: $TARBALL ($(du -h "$TARBALL" | cut -f1))"
echo "Run on the server with: IMAGE_TAG=$TAG docker compose up -d --no-build"
