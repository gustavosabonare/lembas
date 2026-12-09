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

- Docs: https://github.com/MattJColes/herdr-web-browser
- Update: `herdr plugin update herdr-web-browser`, then `herdr-web-browser install-agents` and `install-browser`.
- Logins are manual and private: the browser has its own profile, and every agent that uses it can act on the sites you sign in to. Never import logins on the user's behalf; `import-logins` is the user's choice.
- To keep agent instruction files untouched, set `install_agents = false` in `~/.config/herdr/config.toml` before the first start.
- The plugin is third-party code that runs as the user; the user reviews the install preview.
