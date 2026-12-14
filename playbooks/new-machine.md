# New machine

## Goal

This machine has the whole setup from the repo: files from `manifest` applied, every tool in the tool playbooks installed and verified, and the user knows which logins are still manual.

## Preconditions

- The user already ran `./bootstrap.sh` (git, curl, opencode, files copied). If you are running, an agent exists, so this is true. Check with `command -v git curl opencode`.
- OS is Debian/Ubuntu (`apt`) or macOS (Homebrew).

## Steps

1. **Inspect the machine.** Report OS, which of `git curl brew npm node zsh herdr opencode` exist and their versions. Do not change anything yet.
2. **Preview the files.** Run `./install.sh --dry-run` and show the output. If it reports backups, say which files will be replaced.
3. **Present the plan** to the user: files to be written, tools to install (zsh, oh-my-zsh, zsh-autosuggestions, nvm + Node + pnpm, opencode, herdr, herdr-resurrect), and the method for each (apt/brew -> npm -> curl). Wait for confirmation.
4. **Apply files:** `./install.sh`.
5. **Run each tool playbook**, in this order, following its own steps and confirmations:
   1. `playbooks/zsh-oh-my-zsh.md`
   2. `playbooks/node-nvm.md`
   3. `playbooks/opencode.md`
   4. `playbooks/herdr.md`
   5. `playbooks/herdr-resurrect.md`
   6. `playbooks/browser-mcps.md`
   7. `playbooks/terminal-font.md`
6. **Verify** with each playbook's verification step.
7. **Report**: a table of tool, method used, version, and result. Then list the manual steps left: log in to opencode, `gh auth login`, SSH keys, and anything in `~/.zshrc.local` the user wants for this machine.

## Verification

```sh
./update.sh --plan        # every line should be "unchanged"
zsh --version && node -v && pnpm -v && herdr --version && opencode --version
```

## Rollback

- Files: restore from `~/.lembas-backup/<timestamp>/` (the dry-run output named the path).
- Tools: each tool playbook has its own rollback.

## Notes

- If a tool playbook fails, stop, report the real error and ask the user how to continue. Do not skip it silently.
- Whenever a new tool playbook is added to `AGENTS.md`, add it to step 5.
