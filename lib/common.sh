#!/usr/bin/env bash
# Shared helpers for bootstrap.sh, install.sh and update.sh. Source it, do not run it.
set -euo pipefail

LEMBAS_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MANIFEST="$LEMBAS_ROOT/manifest"
STATE_FILE="${XDG_STATE_HOME:-$HOME/.local/state}/lembas/synced"

log()  { printf '==> %s\n' "$*"; }
warn() { printf 'warn: %s\n' "$*" >&2; }
die()  { printf 'error: %s\n' "$*" >&2; exit 1; }

detect_os() {
  case "$(uname -s)" in
    Darwin) echo macos ;;
    Linux)  echo linux ;;
    *)      echo unknown ;;
  esac
}

have() { command -v "$1" >/dev/null 2>&1; }

hash_file() {
  if have sha256sum; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1
  fi
}

# "~/x" -> "$HOME/x"
expand_path() {
  case "$1" in
    "~/"*) printf '%s\n' "$HOME/${1#\~/}" ;;
    *)     printf '%s\n' "$1" ;;
  esac
}

# Relative paths of all files under a directory (empty output if it does not exist).
# Skips .DS_Store and anything inside .git/.
list_files() {
  [ -d "$1" ] || return 0
  (cd "$1" && find . -type f | sed 's#^\./##' | awk '!/(^|\/)\.DS_Store$/ && !/(^|\/)\.git\//')
}

# Prints "<absolute repo path>\t<absolute machine path>" for each manifest entry.
# An entry ending in "/" is a directory: it expands to every file present on either side,
# so files that exist only on the machine (new) or only in the repo (missing) are both listed.
manifest_pairs() {
  local src dest _ rsrc rdest rel
  while read -r src dest _; do
    case "${src:-}" in ''|'#'*) continue ;; esac
    [ -n "${dest:-}" ] || die "bad manifest line (needs 2 columns): $src"
    case "$src" in
      */)
        [ "${dest%/}" != "$dest" ] || die "directory entry needs a trailing / on both columns: $src $dest"
        rsrc="$LEMBAS_ROOT/$src"
        rdest="$(expand_path "${dest%/}")"
        while IFS= read -r rel; do
          [ -n "$rel" ] && printf '%s\t%s\n' "$rsrc$rel" "$rdest/$rel"
        done < <( { list_files "$rsrc"; list_files "$rdest"; } | sort -u )
        ;;
      *)
        printf '%s\t%s\n' "$LEMBAS_ROOT/$src" "$(expand_path "$dest")"
        ;;
    esac
  done < "$MANIFEST"
}

# Classifies one manifest entry. Prints exactly one of:
#   unchanged           repo and machine are identical
#   machine-changed     machine differs; repo is untouched since last sync (update.sh can copy it to the repo)
#   new-on-machine      file exists on the machine but not in the repo yet
#   repo-newer          repo differs; machine is untouched since last sync (install.sh will apply it)
#   conflict            both sides changed since the last sync (resolve by hand)
#   missing-on-machine  file is in the repo but not on this machine (install.sh will create it)
sync_status() {
  local src="$1" dest="$2" last dest_h repo_h
  [ -f "$dest" ] || { echo missing-on-machine; return; }
  [ -f "$src" ]  || { echo new-on-machine; return; }
  if cmp -s "$src" "$dest"; then echo unchanged; return; fi
  last="$(state_get "$dest")"
  dest_h="$(hash_file "$dest")"
  repo_h="$(hash_file "$src")"
  if [ -n "$last" ] && [ "$repo_h" != "$last" ]; then
    if [ "$dest_h" != "$last" ]; then echo conflict; else echo repo-newer; fi
  else
    echo machine-changed
  fi
}

# Sync state: remembers the hash of each machine path at the last install/update,
# so update.sh can tell which side changed. Lives outside the repo.
state_get() {
  if [ -f "$STATE_FILE" ]; then
    awk -F'\t' -v k="$1" '$1==k {print $2}' "$STATE_FILE"
  fi
}

state_set() {
  local tmp
  mkdir -p "$(dirname "$STATE_FILE")"
  tmp="$(mktemp)"
  if [ -f "$STATE_FILE" ]; then
    awk -F'\t' -v k="$1" '$1!=k' "$STATE_FILE" > "$tmp"
  fi
  printf '%s\t%s\n' "$1" "$2" >> "$tmp"
  mv "$tmp" "$STATE_FILE"
}

# Fail fast on a malformed manifest. `die` inside the process substitutions used by the
# scripts would not stop them, so check once here, in the main shell.
[ -f "$MANIFEST" ] || die "manifest not found: $MANIFEST"
manifest_pairs > /dev/null
