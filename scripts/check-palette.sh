#!/usr/bin/env bash
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
model=$root/config/herdr/subagents-panel/model.js
toml=$root/config/herdr/config.toml

block=$(tr -d '\r' < "$model" | sed -n '/^const THEME = {$/,/^}/p')
if [ "$(printf '%s\n' "$block" | tail -n 1)" != '};' ]; then
  echo 'missing THEME block in config/herdr/subagents-panel/model.js' >&2
  exit 1
fi
if printf '%s\n' "$block" | grep -qF '/*'; then
  echo 'block comments in THEME are not supported in config/herdr/subagents-panel/model.js' >&2
  exit 1
fi
theme=$(printf '%s\n' "$block" | sed 's#//.*##')

custom=$(tr -d '\r' < "$toml" | awk '
  /^[ \t]*\[/ {
    if (state == 1) state = 2
    else if (state == 0 && $0 ~ /^[ \t]*\[[ \t]*theme\.custom[ \t]*\][ \t]*(#.*)?$/) { state = 1; print "@table" }
    next
  }
  state == 1 && /^[ \t]*[A-Za-z0-9_]+[ \t]*=/ {
    k = $0; sub(/^[ \t]*/, "", k); sub(/[ \t]*=.*/, "", k)
    v = $0; sub(/^[^=]*=[ \t]*/, "", v)
    q = substr(v, 1, 1); h = substr(v, 2, 7)
    if ((q == "\"" || q == "\047") && h ~ /^#[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F]$/ && substr(v, 9, 1) == q)
      print k, tolower(h)
  }
')

if ! printf '%s\n' "$custom" | grep -qx '@table'; then
  echo 'missing [theme.custom] table in config/herdr/config.toml' >&2
  exit 1
fi

failed=0
for pair in accent:accent bg:sidebar_bg activeRow:active_row_bg selection:selection_bg red:red; do
  key=${pair%%:*}
  tkey=${pair#*:}

  found=$(printf '%s\n' "$theme" | grep -oE "(^|[^A-Za-z0-9_])$key[ ]*:[ ]*hex\('#[0-9a-fA-F]{6}'\)" || true)
  if [ -z "$found" ]; then
    echo "MISSING THEME.$key in model.js" >&2
    failed=1
    continue
  fi
  if [ "$(printf '%s\n' "$found" | wc -l)" -ne 1 ]; then
    echo "DUPLICATE THEME.$key in model.js" >&2
    failed=1
    continue
  fi
  js=$(printf '%s\n' "$found" | sed "s/.*hex('\(#[0-9a-fA-F]*\)').*/\1/" | tr 'A-F' 'a-f')

  found=$(printf '%s\n' "$custom" | grep "^$tkey #" || true)
  if [ -z "$found" ]; then
    echo "MISSING $tkey in [theme.custom]" >&2
    failed=1
    continue
  fi
  if [ "$(printf '%s\n' "$found" | wc -l)" -ne 1 ]; then
    echo "DUPLICATE $tkey in [theme.custom]" >&2
    failed=1
    continue
  fi
  tv=${found#* }

  if [ "$js" = "$tv" ]; then status='ok      '; else status='MISMATCH'; failed=1; fi
  echo "$status $key / $tkey: model.js $js, config.toml $tv"
done
exit "$failed"
