#!/usr/bin/env bash
# repo -> machine. Copies every file listed in `manifest` to its place on this machine.
# Existing files that differ are backed up to ~/.setup-backup/<timestamp>/ first.
#
# Usage: ./install.sh [--dry-run]
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib/common.sh"

DRY=0
for arg in "$@"; do
  case "$arg" in
    -n|--dry-run) DRY=1 ;;
    -h|--help) sed -n '2,6p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) die "unknown option: $arg" ;;
  esac
done

BACKUP_DIR="$HOME/.setup-backup/$(date +%Y%m%d-%H%M%S)"
copied=0 unchanged=0 backed=0

while IFS=$'\t' read -r src dest; do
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
