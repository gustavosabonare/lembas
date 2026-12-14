#!/usr/bin/env bash
# machine -> repo. Copies files that changed on this machine back into the repo.
# You (or an agent) then review with `git diff` and commit.
#
# Usage:
#   ./update.sh --plan            Read-only. Prints one line per manifest entry:
#                                   <status><TAB><repo path><TAB><machine path>
#                                 Statuses: unchanged, machine-changed, new-on-machine,
#                                 repo-newer, conflict, missing-on-machine.
#   ./update.sh                   Interactive: shows each diff and asks before copying.
#   ./update.sh --yes             Copies every machine-changed / new-on-machine file, no prompts.
#   ./update.sh --yes --only <repo path>
#                                 Same, but only for the given manifest entry
#                                 (e.g. config/zsh/.zshrc). Can be repeated.
# Files with status `conflict` are never copied.
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib/common.sh"

PLAN=0 YES=0 ONLY=()
while [ $# -gt 0 ]; do
  case "$1" in
    --plan) PLAN=1 ;;
    -y|--yes) YES=1 ;;
    --only) shift; [ $# -gt 0 ] || die "--only needs a repo path"; ONLY+=("$1") ;;
    -h|--help) sed -n '2,17p' "${BASH_SOURCE[0]}"; exit 0 ;;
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

updated=0 conflicts=0 behind=0

while IFS=$'\t' read -r src dest; do
  rel="${src#"$LEMBAS_ROOT"/}"
  wanted "$rel" || continue
  status="$(sync_status "$src" "$dest")"

  if [ "$PLAN" -eq 1 ]; then
    printf '%s\t%s\t%s\n' "$status" "$rel" "$dest"
    continue
  fi

  case "$status" in
    unchanged)
      state_set "$dest" "$(hash_file "$dest")"
      ;;
    missing-on-machine)
      log "skip $rel (not present on this machine)"
      ;;
    repo-newer)
      log "skip $rel (repo is newer than the machine; run ./install.sh)"
      behind=$((behind + 1))
      ;;
    conflict)
      warn "CONFLICT $rel: repo and machine both changed since the last sync. Merge by hand, then re-run."
      conflicts=$((conflicts + 1))
      ;;
    machine-changed|new-on-machine)
      log "changed on machine: $rel"
      if [ -f "$src" ]; then
        diff -u --label "repo/$rel" --label "machine/$dest" "$src" "$dest" || true
      else
        echo "(new file in repo)"
      fi
      ans="y"
      if [ "$YES" -eq 0 ]; then
        read -r -p "Copy machine -> repo? [y/N] " ans </dev/tty || ans="n"
      fi
      case "$ans" in
        y|Y|yes)
          mkdir -p "$(dirname "$src")"
          cp "$dest" "$src"
          state_set "$dest" "$(hash_file "$dest")"
          updated=$((updated + 1))
          ;;
        *) log "left $rel unchanged" ;;
      esac
      ;;
  esac
done < <(manifest_pairs)

if [ "$PLAN" -eq 0 ]; then
  log "done: $updated copied to repo, $conflicts conflicts, $behind behind the repo"
  [ "$updated" -eq 0 ] || log "review with 'git diff' and commit"
fi
