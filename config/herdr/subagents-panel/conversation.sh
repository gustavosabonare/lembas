#!/bin/sh
if [ -z "$OC_SESSION" ]; then
  echo "subagents-panel: OC_SESSION is not set" >&2
  exit 2
fi
oc=$(command -v opencode 2>/dev/null)
[ -n "$oc" ] || oc="$HOME/.opencode/bin/opencode"
if [ -n "$OC_DIR" ] && [ -d "$OC_DIR" ]; then cd "$OC_DIR" || exit 1; fi
unset HERDR_PANE_ID HERDR_ENV
exec "$oc" --session "$OC_SESSION"
