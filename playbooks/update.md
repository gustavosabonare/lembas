# Update the setup

## Goal

The repo and this machine agree: changes made on the machine are saved into the repo (and committed locally), and changes made in the repo are applied to the machine.

## Preconditions

- The user asked for this. Never run it on your own.
- The repo is a git checkout. Run `git status` first; if there are uncommitted changes you did not make, tell the user before going on.

## Steps

1. **Get the plan.** Run `./update.sh --plan`. Each line is `<status><TAB><repo path><TAB><machine path>`.
2. **Explain each non-`unchanged` line** to the user:
   - `machine-changed` / `new-on-machine`: changed on the machine, not yet in the repo. Show `diff -u <repo path> <machine path>` (or the file for `new-on-machine`). Do not show files that may contain secrets; skip them and say so.
   - `repo-newer`: the repo has changes the machine lacks. Preview with `./install.sh --dry-run`.
   - `conflict`: both sides changed. Show both diffs against each other, propose a merged version, and ask which to keep. Write the merge into the **repo** file, then run `./install.sh` (it backs up the machine's version first).
   - `missing-on-machine`: the file is in the repo only. `./install.sh` will create it.
3. **Ask the user** which entries to apply. Wait for the answer.
4. **Machine -> repo**, per approved entry: `./update.sh --yes --only <repo path>`.
5. **Repo -> machine**: `./install.sh` (it backs up whatever it overwrites).
6. **Commit locally** if the repo changed: `git add` the specific files, and a short imperative message (for example `Update zsh config`). Do not push. Tell the user it is not pushed and that they can ask you to.
7. Run `./update.sh --plan` again.

## Verification

`./update.sh --plan` shows only `unchanged` lines, except entries the user chose to leave alone. `git status` is clean or only has the changes the user chose not to commit.

## Rollback

- Repo: `git revert <commit>` (or `git reset --soft HEAD~1` for an unpushed commit, after asking).
- Machine: restore from `~/.lembas-backup/<timestamp>/`.

## Notes

- `update.sh` never copies `conflict` entries, by design.
- If the user also changed a tool (new version, new plugin), that is a playbook change, not a file change: update the matching playbook and mention it.
