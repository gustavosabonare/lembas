# herdr-web-browser

## Goal

The `herdr-web-browser` plugin is installed in herdr, the `herdr-web-browser` command is on `PATH`, and agents (opencode, Claude Code, Codex, Pi) open web previews in it.

## Preconditions

- herdr 0.9 or newer is installed (`playbooks/herdr.md`): `herdr --version`.
- `cargo` is installed (the plugin is built from source): `cargo --version`. If missing, ask the user before installing Rust (brew: `brew install rust`; otherwise `curl https://sh.rustup.rs -sSf | sh`).
- `git` is installed.

## Steps

Skip the install if `herdr plugin list` already shows `herdr-web-browser`.

1. **herdr plugin** (the only supported method; there is no brew or npm package): ask the user to confirm, then `herdr plugin install MattJColes/herdr-web-browser`. Add `--yes` only after the user reviewed the preview. It clones, builds with cargo and registers the plugin.
2. **Start herdr once.** On every start herdr runs `herdr-web-browser startup`, which:
   - symlinks `herdr-web-browser` into `~/.local/bin`,
   - runs `install-agents` (adds a skill and an instruction section to each agent's global instructions, for example `~/.config/opencode/AGENTS.md`),
   - the first time, downloads Chrome for Testing in the background (`install-browser`, about 200 MB).

   If you cannot start herdr, run `herdr-web-browser install-cli`, `install-agents` and `install-browser` by hand.
3. Do not track `~/.config/opencode/AGENTS.md` or the plugin's profile in the repo: the plugin manages them.

## Verification

```sh
herdr plugin list                  # shows herdr-web-browser, enabled
herdr-web-browser --help           # command is on PATH
herdr-web-browser status           # "not running" is fine until the first open
```

Optionally: `herdr-web-browser open <url> --show` inside herdr.

## Rollback

```sh
herdr-web-browser uninstall        # agent instructions, desktop mods, CLI link (add --purge for profile, logins, Chrome)
herdr plugin uninstall herdr-web-browser
```

## Notes

- **Running as root** (for example WSL as root): Chrome refuses to start without `--no-sandbox` (`chrome.log` says "Running as root without --no-sandbox"), and the plugin has no option for it. Prefer a non-root user. Otherwise, with the user's confirmation, wrap the binary (this lowers browser isolation, and `install-browser` undoes it, so redo it after each run):
  ```sh
  cd ~/.local/state/herdr/plugins/herdr-web-browser/chrome-for-testing/chrome-linux64
  mv chrome chrome.real
  printf '#!/bin/sh\nexec "$(dirname "$0")/chrome.real" --no-sandbox "$@"\n' > chrome && chmod +x chrome
  ```
  Test with `herdr-web-browser open https://www.google.com` and `herdr-web-browser text`.
- **Black pane with `--show`**: the live view draws Kitty images, and terminals without Kitty graphics (Windows Terminal under WSL) show a black pane. Fix: create `~/.config/herdr/plugins/config/herdr-web-browser/config.toml` with `view_renderer = "blocks"` (low resolution, truecolor half blocks; `"octants"` is sharper if the font has them), close the black pane (`herdr pane close <id>`) and run `herdr-web-browser open <url> --show` again. The blocks and octants modes are pixelated; for a sharp view use a Kitty-graphics terminal. On Windows + WSL that is WezTerm (`winget install wez.wezterm`) with `config.enable_kitty_graphics = true` and `config.default_domain = 'WSL:<distro>'` in `%USERPROFILE%\.wezterm.lua` (off by default; set `view_renderer = "kitty"` or remove the line). This file is terminal-specific and stays out of the repo. Alternative: `herdr-web-browser mode headed` opens Chrome as its own window (WSLg, `DISPLAY` must be set) outside herdr; `mode headless` goes back.
- Docs: https://github.com/MattJColes/herdr-web-browser
- Update: `herdr plugin update herdr-web-browser`, then `herdr-web-browser install-agents` and `install-browser`.
- Logins are manual and private: the browser has its own profile, and every agent that uses it can act on the sites you sign in to. Never import logins on the user's behalf; `import-logins` is the user's choice.
- To keep agent instruction files untouched, set `install_agents = false` in `~/.config/herdr/config.toml` before the first start.
- The plugin is third-party code that runs as the user; the user reviews the install preview.
