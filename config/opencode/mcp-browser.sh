#!/bin/sh
# Launcher for the browser MCP servers declared in opencode.jsonc.
# Usage: sh mcp-browser.sh playwright|chrome-devtools
# Writes nothing to stdout itself: stdout is the MCP stdio channel.
#
# - Loads the nvm default Node: the opencode service keeps the PATH it was started
#   with, which may point at an older Node (chrome-devtools-mcp needs >= 20.19).
# - Both servers use Playwright's Chromium (no system Chrome needed); install it with
#   the command in playbooks/browser-mcps.md.
# - Chrome refuses to start as root with its sandbox on, so --no-sandbox is added
#   only when running as root.
set -e

# Keep this version in sync with playbooks/browser-mcps.md: the Chromium build
# that `playwright install` downloads belongs to this version.
PLAYWRIGHT_MCP=@playwright/mcp@0.0.86

if [ -s "$HOME/.nvm/nvm.sh" ]; then
  . "$HOME/.nvm/nvm.sh" --no-use
  nvm use --silent default >/dev/null 2>&1 || true
fi

case "$1" in
  playwright)
    exec npx -y "$PLAYWRIGHT_MCP" --browser chromium --headless --isolated
    ;;
  chrome-devtools)
    set -- --headless --isolated
    chrome=$(ls -d "$HOME"/.cache/ms-playwright/chromium-*/chrome-linux*/chrome 2>/dev/null | sort -V | tail -n 1)
    # Without Playwright's Chromium (for example on macOS), fall back to the system Chrome.
    [ -n "$chrome" ] && set -- "$@" --executablePath "$chrome"
    [ "$(id -u)" = 0 ] && set -- "$@" --chrome-arg=--no-sandbox
    exec npx -y chrome-devtools-mcp@latest "$@"
    ;;
  *)
    echo "usage: mcp-browser.sh playwright|chrome-devtools" >&2
    exit 64
    ;;
esac
