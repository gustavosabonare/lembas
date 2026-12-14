# Add something to the setup

## Goal

A new config file and/or tool is tracked by the repo, so that `new-machine.md` reproduces it on any machine. The change is committed locally.

## Preconditions

- The user asked for it, and said what to add (a config file, a tool, or both).
- Run `git status` first and note any uncommitted changes that are not yours.

## Steps

1. **Classify the request**:
   - *Config file* that already exists on this machine (for example `~/.config/foo/config.toml`).
   - *Tool* to install (and maybe configure).
   - Both.
2. **Check it is safe to track.** Do not track anything that holds credentials, tokens, keys, history, caches, sockets, logs or machine-specific paths. If a file mixes portable and private settings, propose a portable subset and ask. When in doubt, ask.
3. **Config file**:
   1. Pick `config/<tool>/<file>` as the repo path. Keep the tool's own file name.
   2. Copy the file there, then add one line to `manifest`: `config/<tool>/<file>  ~/<machine path>`.
   3. Preview with `./install.sh --dry-run`, show it, then `./install.sh` (it syncs state, and backs up if needed).
4. **Tool**:
   1. Find the official install methods (docs, `brew info`, `npm view`). Pick per `AGENTS.md`: apt/brew -> npm -> curl, and confirm the package really is the tool and the version matches the one the user runs.
   2. Copy `playbooks/_template.md` to `playbooks/<tool>.md` and fill every section: methods, verification, rollback, manual logins.
   3. Add the playbook to the table in `AGENTS.md` and to step 5 of `playbooks/new-machine.md`.
   4. Install the tool here by following the new playbook, so it is tested once for real. Do not mark it done if verification fails.
5. **Update docs**: add a row to "What is tracked" in `README.md` if a config file was added.
6. **Commit locally** with specific `git add` paths and a short imperative message (for example `Add tmux config`). Do not push; tell the user it is not pushed.

## Verification

```sh
./update.sh --plan                 # new entry shows "unchanged"
git status                         # only intended files, nothing secret
git show --stat HEAD               # review what was committed
```

## Rollback

`git reset --soft HEAD~1` (unpushed, after asking), remove the `manifest` line and the copied file, and restore the machine file from `~/.lembas-backup/<timestamp>/` if `install.sh` changed it.

## Notes

- `manifest` entries ending in `/` (on both columns) cover a whole directory, recursively. New files inside it show up as `new-on-machine` in `./update.sh --plan`.
- **A new skill**: install it however the user likes (for example `npx skills add`), then run `./update.sh --plan` and apply the new `skills/...` entries and the changed `config/agents/skill-lock.json` with `--only`. No manifest change is needed.
- tmux, nvim and zsh plugins are not set up yet; this flow is how they get added.
