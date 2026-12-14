# opencode

## Goal

opencode **2.x** is installed, on `PATH`, and configured with `config/opencode/cli.json` (built-in theme `orng`).

## Preconditions

- `git` and `curl` are installed.
- If the npm method is wanted, run `playbooks/node-nvm.md` first (it provides `npm`).
- Know the target version: the npm package `@opencode/cli` is the reference (`npm view @opencode/cli version`, currently 2.5.0). Do **not** use the npm package `opencode-ai`: that is the 1.x line.

## Steps

Skip everything if `opencode --version` already reports 2.x at the reference version or newer.

Pick the first method that works **and** gives a 2.x version at least as new as the reference:

1. **brew** (macOS, or Linux if brew already exists): `brew install opencode`. Check `opencode --version`. The brew formula can lag behind npm (it was 2.4.6 while npm had 2.5.0). If it lags and `npm` is available, use method 2 instead (`brew uninstall opencode` first if you installed it in this run).
2. **npm** (if `npm` is available): `npm install -g @opencode/cli`. It provides the `opencode` and `opencode2` binaries.
3. **curl** (last resort): ask the user to confirm, then `curl -fsSL https://opencode.ai/install | bash`. It installs to `~/.opencode/bin`, which `config/zsh/.zshrc` already adds to `PATH`.

Then apply the config from the repo root: `./install.sh --dry-run`, show the output, then `./install.sh`.

## Verification

```sh
opencode --version        # expect 2.x, at least the reference version
cat ~/.config/opencode/cli.json
```

Report which method was used and the version.

## Rollback

- brew: `brew uninstall opencode`
- npm: `npm uninstall -g @opencode/cli`
- curl: `rm -rf ~/.opencode`
- Config: restore from `~/.lembas-backup/<timestamp>/`.

## Notes

- Authenticate manually (the user does this, never the agent): start `opencode` and follow its login flow. Credentials are never stored in this repo. `~/.config/opencode/service.json` holds a password and is git-ignored.
- Docs: https://opencode.ai
