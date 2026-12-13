#!/usr/bin/env bash
# Caseload Desk: build and install on this Mac.
#
#   bash scripts/install-mac.sh            build, install to ~/Applications, open it
#   bash scripts/install-mac.sh --check    only check what this Mac needs, change nothing
#
# Needs Node.js 20 or newer and the Xcode command line tools (for codesign).
# The app is built on this Mac for this Mac's chip, then signed "ad hoc" (no Apple
# developer account needed), so macOS lets it open. Nothing is sent anywhere.
# Re-running it updates an existing install; the app's data is kept.
set -euo pipefail

APP_NAME="Caseload Desk"
DEST="${CASELOAD_INSTALL_DIR:-$HOME/Applications}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CHECK_ONLY=0
[ "${1:-}" = "--check" ] && CHECK_ONLY=1

say()  { printf '\n==> %s\n' "$*"; }
fail() { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

# ---- 1. what this Mac needs ----
say "Checking this Mac"
[ "$(uname -s)" = "Darwin" ] || fail "This script is for macOS. On Windows use the installer instead (see README)."

case "$(uname -m)" in
  arm64)  ARCH=arm64; OUT="mac-arm64" ;;
  x86_64) ARCH=x64;   OUT="mac" ;;
  *) fail "Unknown processor: $(uname -m)" ;;
esac
echo "macOS $(sw_vers -productVersion), $ARCH"

MISSING=""
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$NODE_MAJOR" -lt 20 ]; then MISSING="$MISSING node>=20(found $(node -v))"; else echo "Node.js $(node -v)"; fi
else
  MISSING="$MISSING node"
fi
command -v npm >/dev/null 2>&1 || MISSING="$MISSING npm"
if xcode-select -p >/dev/null 2>&1 && command -v codesign >/dev/null 2>&1; then echo "Command line tools: ok"; else MISSING="$MISSING xcode-command-line-tools"; fi
FREE_GB="$(df -g "$ROOT" | awk 'NR==2 {print $4}')"
echo "Free disk space: ${FREE_GB} GB (about 2 GB is needed while building)"
[ "${FREE_GB:-0}" -ge 2 ] || MISSING="$MISSING disk-space"

if [ -n "$MISSING" ]; then
  echo
  echo "MISSING:$MISSING"
  echo "  node / npm                -> install Node.js 20 or newer (LTS) from https://nodejs.org, or: brew install node"
  echo "  xcode-command-line-tools  -> run: xcode-select --install   (a macOS window asks to confirm)"
  echo "  disk-space                -> free up at least 2 GB"
  exit 2
fi
if [ "$CHECK_ONLY" = 1 ]; then echo; echo "READY: everything needed is installed."; exit 0; fi

# ---- 2. build ----
cd "$ROOT"
say "Installing packages (downloads about 300 MB the first time)"
if ! npm ci --no-audit --no-fund; then
  echo "npm ci failed, trying npm install instead"
  npm install --no-audit --no-fund
fi

say "Building the app for $ARCH (a few minutes)"
rm -rf "dist/$OUT"
CSC_IDENTITY_AUTO_DISCOVERY=false npx --no-install electron-builder --mac dir "--$ARCH" -c.mac.identity=null --publish never
BUILT="dist/$OUT/$APP_NAME.app"
[ -d "$BUILT" ] || fail "The build did not produce $BUILT"

say "Signing for this Mac (ad hoc)"
codesign --force --deep --sign - "$BUILT"
codesign --verify --deep "$BUILT"

# ---- 3. install ----
say "Installing to $DEST"
mkdir -p "$DEST"
osascript -e "tell application \"$APP_NAME\" to quit" >/dev/null 2>&1 || true
rm -rf "$DEST/$APP_NAME.app"
ditto "$BUILT" "$DEST/$APP_NAME.app"
xattr -dr com.apple.quarantine "$DEST/$APP_NAME.app" 2>/dev/null || true

say "Opening $APP_NAME"
open "$DEST/$APP_NAME.app"
echo
echo "INSTALLED: $DEST/$APP_NAME.app"
echo "It is also in Launchpad and Spotlight as \"$APP_NAME\"."
