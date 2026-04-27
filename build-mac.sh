#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────
# build-mac.sh  —  BertinoWaveHunter v1.9.0 macOS DMG builder
# Run this script on the Mac AFTER copying the repository.
#
# Prerequisites (install once):
#   brew install node
#   npm install -g electron-builder   (or use local npx)
#
# Usage:
#   chmod +x build-mac.sh
#   ./build-mac.sh
# ─────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "═══════════════════════════════════════════"
echo "  BertinoWaveHunter — macOS DMG build"
echo "═══════════════════════════════════════════"

# ── 1. Regenerate icon.icns from icon.png ─────────────────────────
echo ""
echo "▶ Generating icon.icns from assets/icon.png …"
if [ -f "assets/icon.png" ]; then
  ICONSET="assets/icon.iconset"
  mkdir -p "$ICONSET"
  for size in 16 32 64 128 256 512; do
    sips -z $size $size assets/icon.png --out "${ICONSET}/icon_${size}x${size}.png"         &>/dev/null
    sips -z $((size*2)) $((size*2)) assets/icon.png --out "${ICONSET}/icon_${size}x${size}@2x.png" &>/dev/null
  done
  iconutil -c icns "$ICONSET" -o assets/icon.icns
  rm -rf "$ICONSET"
  echo "  ✓ assets/icon.icns rebuilt"
else
  echo "  ⚠  assets/icon.png not found — using stub icon.icns"
fi

# ── 2. Install dependencies ───────────────────────────────────────
echo ""
echo "▶ Installing npm dependencies …"
npm install --legacy-peer-deps

# ── 3. Build universal DMG ────────────────────────────────────────
echo ""
echo "▶ Building universal DMG (Intel + Apple Silicon) …"
npx electron-builder --mac dmg --arm64 --x64 \
  --config.directories.output=dist-mac

echo ""
echo "═══════════════════════════════════════════"
echo "  ✓ Build complete → dist-mac/"
ls dist-mac/*.dmg 2>/dev/null || true
echo "═══════════════════════════════════════════"
