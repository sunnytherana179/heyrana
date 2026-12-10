#!/bin/sh
# Rebuilds the standalone viewer, the Windows .exe and the downloads served by the website.
# Needs: Node 18+ and Go 1.21+. Run from the repo root:  sh exe/build.sh
set -e
node scripts/build-standalone.mjs exe/dxf-viewer.html --local
node scripts/build-standalone.mjs public/downloads/dxf-opener-offline.html
cd exe
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H=windowsgui" -o ../public/downloads/dxf-opener.exe .
echo "built public/downloads/dxf-opener.exe"
