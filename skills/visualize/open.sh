#!/usr/bin/env bash
# Open a local HTML file in the default browser: WSL, macOS or Linux.
# Usage: open.sh <file.html>
set -euo pipefail

file="${1:?usage: open.sh <file.html>}"
[ -f "$file" ] || { echo "open.sh: no such file: $file" >&2; exit 1; }
file="$(cd "$(dirname "$file")" && pwd)/$(basename "$file")"

if grep -qi microsoft /proc/version 2>/dev/null; then
  # WSL: hand Windows a \\wsl$\... path so its browser can read the file.
  win="$(wslpath -w "$file")"
  if command -v wslview >/dev/null 2>&1; then wslview "$win"
  else explorer.exe "$win" || true   # explorer.exe exits 1 even on success
  fi
elif command -v open >/dev/null 2>&1 && [ "$(uname)" = Darwin ]; then
  open "$file"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$file" >/dev/null 2>&1 &
else
  echo "open.sh: no browser opener found; open it manually: file://$file" >&2
  exit 1
fi
echo "opened file://$file"
