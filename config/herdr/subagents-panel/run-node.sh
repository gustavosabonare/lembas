#!/bin/sh
# Run a script of this plugin with Node: node from PATH, else the newest nvm install
# (herdr may start plugin commands without nvm's PATH). Usage: sh run-node.sh <script.js> [args...]
dir=$(cd "$(dirname "$0")" && pwd)
node_bin=$(command -v node 2>/dev/null)
if [ -z "$node_bin" ]; then
  # Pick the highest vX.Y.Z under ~/.nvm (numeric sort on each part).
  node_bin=$(for n in "$HOME"/.nvm/versions/node/v*/bin/node; do
      [ -x "$n" ] || continue
      v=${n#"$HOME"/.nvm/versions/node/v}; v=${v%%/*}
      echo "$v $n"
    done | sort -t. -k1,1n -k2,2n -k3,3n | tail -n 1 | cut -d' ' -f2-)
fi
if [ -z "$node_bin" ]; then
  echo "subagents-panel: node not found (PATH or ~/.nvm)" >&2
  exit 127
fi
script=$1
shift
exec "$node_bin" "$dir/$script" "$@"
