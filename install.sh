#!/usr/bin/env bash
# repo -> machine. Copies every file listed in `manifest` to its place on this machine.
# Existing files that differ are backed up to ~/.lembas-backup/<timestamp>/ first.
#
# Usage: ./install.sh [--dry-run] [--only <repo path>]...
#   --only limits the run to the given repo file (e.g. config/zsh/.zshrc). Can be repeated.
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib/common.sh"

DRY=0 ONLY=()
while [ $# -gt 0 ]; do
  case "$1" in
    -n|--dry-run) DRY=1 ;;
    --only) shift; [ $# -gt 0 ] || die "--only needs a repo path"; ONLY+=("$1") ;;
    -h|--help) sed -n '2,7p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) die "unknown option: $1" ;;
  esac
  shift
done

wanted() {
  [ "${#ONLY[@]}" -eq 0 ] && return 0
  local o
  for o in "${ONLY[@]}"; do [ "$o" = "$1" ] && return 0; done
  return 1
}

BACKUP_DIR="$HOME/.lembas-backup/$(date +%Y%m%d-%H%M%S)"
copied=0 unchanged=0 backed=0

while IFS=$'\t' read -r src dest; do
  wanted "${src#"$LEMBAS_ROOT"/}" || continue
  if [ ! -f "$src" ]; then
    # Only on the machine, not tracked yet (normal inside a directory entry). Never touched here.
    log "skip    $dest (not in the repo; ./update.sh --plan shows it as new-on-machine)"
    continue
  fi

  if [ -f "$dest" ]; then
    if cmp -s "$src" "$dest"; then
      [ "$DRY" -eq 1 ] || state_set "$dest" "$(hash_file "$dest")"
      unchanged=$((unchanged + 1))
      continue
    fi
    last="$(state_get "$dest")"
    if [ -n "$last" ] && [ "$(hash_file "$dest")" != "$last" ]; then
      warn "$dest has local changes not in the repo (they will be in the backup; run update.sh first to keep them)"
    fi
    log "backup  $dest -> $BACKUP_DIR${dest}"
    if [ "$DRY" -eq 0 ]; then
      mkdir -p "$(dirname "$BACKUP_DIR$dest")"
      cp -p "$dest" "$BACKUP_DIR$dest"
    fi
    backed=$((backed + 1))
  fi

  log "install $dest"
  if [ "$DRY" -eq 0 ]; then
    mkdir -p "$(dirname "$dest")"
    cp "$src" "$dest"
    state_set "$dest" "$(hash_file "$dest")"
  fi
  copied=$((copied + 1))
done < <(manifest_pairs)

prefix=""; [ "$DRY" -eq 1 ] && prefix="(dry-run) "
log "${prefix}done: $copied installed, $unchanged already up to date, $backed backed up"
