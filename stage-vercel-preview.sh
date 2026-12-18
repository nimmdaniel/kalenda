#!/usr/bin/env bash
set -euo pipefail

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
web_output=${1:?Kalenda web build .output directory required}
web_origin=${2:?running local Kalenda web origin required}
stage=${3:?empty staging directory required}

test -d "$web_output/public"
mkdir -p "$stage"
test -z "$(ls -A "$stage")"
mkdir -p "$stage/api" "$stage/public"
cp "$root"/{package.json,package-lock.json,preview-context.mjs,preview-handler.mjs} "$stage/"
cp "$root/api/preview.mjs" "$stage/api/"
cp "$root/vercel.preview.json" "$stage/vercel.json"
cp -a "$web_output/public/." "$stage/public/"
curl -fsS "$web_origin/b/erstgespraech" -o "$stage/public/erstgespraech-preview.html"
cp -a "$root/gym-check" "$stage/"
cp "$root/api/gym-check.mjs" "$stage/api/"
cp "$root/google-delivery.mjs" "$stage/"
curl -fsS "$web_origin/b/gym-check" -o "$stage/public/gym-check-preview.html"
