#!/bin/sh
if [ -z "$OC_SESSION" ]; then
  echo "subagents-panel: OC_SESSION is not set" >&2
  exit 2
fi
oc=$(command -v opencode 2>/dev/null)
[ -n "$oc" ] || oc="$HOME/.opencode/bin/opencode"
if [ -n "$OC_DIR" ] && [ -d "$OC_DIR" ]; then cd "$OC_DIR" || exit 1; fi
exec env -u HERDR_PANE_ID -u HERDR_ENV "$oc" --session "$OC_SESSION"
