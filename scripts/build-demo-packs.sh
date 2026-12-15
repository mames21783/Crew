#!/bin/sh
# Rebuilds demo-packs.js (the demo's copy of the real app's trade calculators).
set -e
cd "$(dirname "$0")/.."
npx --yes esbuild@0.24.2 scripts/demo-packs-entry.ts --bundle --format=iife --target=es2019 --minify --outfile=demo-packs.js
