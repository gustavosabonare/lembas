# herdr

## Goal

herdr (terminal workspace manager for AI coding agents) is installed, on `PATH`, and configured with `config/herdr/config.toml` (theme `orng`: vesper base with orng colors, system notifications, onboarding off).

## Preconditions

- `curl` is installed.
- `~/.local/bin` is on `PATH` (`config/zsh/.zshrc` does this).

## Steps

Skip the install if `herdr --version` already works.

1. **brew** (macOS, or Linux if brew already exists): `brew install herdr`.
2. **npm**: not an option. The `herdr` package on npm is only a reserved name (0.0.0).
3. **curl**: ask the user to confirm, then `curl -fsSL https://herdr.dev/install.sh | sh`. It installs to `~/.local/bin` (override with `HERDR_INSTALL_DIR`).

Then apply the config from the repo root: `./install.sh --dry-run`, show the output, then `./install.sh`.

## Verification

```sh
herdr --version     # reference: 0.9.5
cat ~/.config/herdr/config.toml
```

Report which method was used and the version.

## Rollback

- brew: `brew uninstall herdr`
- curl: `rm ~/.local/bin/herdr`
- Config: restore from `~/.setup-backup/<timestamp>/`.

## Notes

- Docs: https://herdr.dev
- herdr creates runtime files next to the config (`*.sock`, `*.log`, `session*.json`). They are not in the manifest and must stay out of the repo.
