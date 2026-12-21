#!/bin/bash
# Builds on the server from ~/nestly-src and puts the result in ~/nestly-app/release.
set -euo pipefail
export PATH="/opt/alt/alt-nodejs24/root/usr/bin:$PATH"
SRC="$HOME/nestly-src"; APP="$HOME/nestly-app"
cd "$SRC"
npm ci --no-audit --no-fund
if [ -f "$APP/.env" ]; then set -a; . "$APP/.env"; set +a; fi
# This host's glibc is too old for Turbopack, so build with webpack.
BUILD_CPUS=2 NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack
cp -r public .next/standalone/
cp -r .next/static .next/standalone/.next/
mkdir -p "$APP/release" "$APP/tmp"
rsync -a --delete .next/standalone/ "$APP/release/"
cp deploy/app.js "$APP/app.js"
touch "$APP/tmp/restart.txt"
echo BUILD-OK
