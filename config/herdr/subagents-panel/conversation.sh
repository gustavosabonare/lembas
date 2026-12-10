#!/bin/sh
# Plugin pane `conversation`: open the subagent session $OC_SESSION in OpenCode, in $OC_DIR if set.
# HERDR_PANE_ID and HERDR_ENV are removed so herdr's OpenCode integration (and the opencode
# herdr plugin) stay inactive in this pane. OPENCODE_NAV_ID (set by the panel) passes through, so the
# herdr-context TUI plugin serves a nav socket the panel uses to switch this pane to another subagent.
if [ -z "$OC_SESSION" ]; then
  echo "subagents-panel: OC_SESSION is not set" >&2
  exit 2
fi
oc=$(command -v opencode 2>/dev/null)
[ -n "$oc" ] || oc="$HOME/.opencode/bin/opencode"
if [ -n "$OC_DIR" ] && [ -d "$OC_DIR" ]; then cd "$OC_DIR" || exit 1; fi
exec env -u HERDR_PANE_ID -u HERDR_ENV "$oc" --session "$OC_SESSION"
