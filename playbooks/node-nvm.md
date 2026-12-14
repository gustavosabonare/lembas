# Node via nvm (+ pnpm)

## Goal

nvm is installed in `~/.nvm` and loaded by `~/.zshrc`, the current Node LTS is installed and is the default, and `pnpm` works.

## Preconditions

- `curl` and `git` are installed.
- `~/.zshrc` exists. On a new machine, `bootstrap.sh` already copied it from the repo.
- Run this playbook **before** `playbooks/opencode.md`: the npm method for opencode needs Node.

## Steps

1. **Check first.** If `. ~/.nvm/nvm.sh && nvm --version` works, nvm is already installed: skip step 2 unless the user wants to upgrade it.
2. **Install nvm.** This is a documented exception to the "apt/brew -> npm -> curl" rule in `AGENTS.md`: the nvm maintainers do not support the Homebrew formula, and there is no apt or npm package, so use the official installer (curl). Ask the user to confirm before piping a remote script to a shell. `PROFILE` makes the target file explicit instead of guessed; the file must already exist.
   ```sh
   curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | PROFILE="$HOME/.zshrc" bash
   ```
   (`v0.41.0` was the latest release when this was written; check https://github.com/nvm-sh/nvm/releases.) The installer appends two lines to `~/.zshrc` (`export NVM_DIR=...` and the `nvm.sh` source line) and does not duplicate them if they are already there. Do **not** add the plugin `nvm` or `nodenv` to `plugins=()`.
3. **Capture the nvm lines into the repo, once.** `~/.zshrc` is managed by this repo, so the installer's edit shows up as drift. From the repo root run `./update.sh --plan`: `config/zsh/.zshrc` should be `machine-changed`. Show `diff -u config/zsh/.zshrc ~/.zshrc` and check that the only difference is the nvm lines, then `./update.sh --yes --only config/zsh/.zshrc`. After this, the repo's `.zshrc` has the nvm block, so other machines get it from `install.sh` and the installer finds it already there. If the plan says `conflict`, stop and follow `playbooks/update.md`.
4. **Node.** Open a new shell, or `. ~/.nvm/nvm.sh`, then:
   ```sh
   nvm install --lts
   nvm alias default 'lts/*'
   ```
   The current LTS is the default on purpose: Node 20 reached end of life on 2026-04-30. If the user needs another version for a project, `nvm install <v>` next to it is fine.
5. **pnpm.** Skip if `pnpm -v` works. Order: brew (`brew install pnpm`, when brew exists), else npm (`npm install -g pnpm`).

## Verification

```sh
zsh -i -c 'nvm --version; node -v; npm -v; pnpm -v; nvm alias default'
./update.sh --plan      # config/zsh/.zshrc must be "unchanged"
```

Report the nvm, Node and pnpm versions and the method used for each.

## Rollback

- Node versions: `nvm uninstall <version>`.
- nvm: `rm -rf ~/.nvm`, then remove the two nvm lines from `~/.zshrc` (or restore the file from `~/.lembas-backup/<timestamp>/`), and from `config/zsh/.zshrc` in the repo if they were captured.
- pnpm: `npm uninstall -g pnpm` (or `brew uninstall pnpm`).

## Notes

- **pnpm via npm is per Node version.** A global package lives inside the Node version that installed it. After `nvm install` of a new version, run `npm install -g pnpm` again, or reinstall the globals with `nvm install <v> --reinstall-packages-from=<old>`.
- **The machine the repo came from** already has nvm 0.39.7 and Node 12, 14, 18, 20 and 26, loaded by the `nvm` plugin of its old `~/.zshrc`. If the repo's `.zshrc` is applied there, nvm stops loading until step 2 is run (it is idempotent: it upgrades nvm in place and re-adds the lines), and then step 3.
- Do not install `nodenv`. One version manager is enough, and the old `nodenv` plugin was configured on a machine where nodenv was never installed.
- Docs: https://github.com/nvm-sh/nvm
