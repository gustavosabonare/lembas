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

Then install the OpenCode integration (needs opencode installed, `playbooks/opencode.md`): `herdr integration install opencode`. It reports OpenCode's state to herdr and lets herdr resume the same OpenCode conversation after a server restart (`[session] resume_agents_on_restore`, on by default). It is idempotent.

It writes generated files into `~/.config/opencode/` (`plugins/herdr-agent-state.js`, `herdr-tui-session.js`, `herdr-opencode/tui.js`, `tui.jsonc`), which are not tracked, and registers `"plugins": ["./herdr-opencode"]` in `cli.json`, which is tracked: the repo copy already contains that line, so `install.sh` keeps it. Restart any running OpenCode TUI afterwards.

The repo adds its own OpenCode TUI plugin, `config/opencode/herdr-context/` (registered as `"./herdr-context"` in `cli.json`). It reports the session's context usage (for example `96K/1M 10%`) to herdr as the pane metadata token `context`, and `config/herdr/config.toml` shows it as `$context` on the Agents sidebar row. It reads the experimental OpenCode endpoint `GET /api/experimental/session/:id/context/usage`; if an OpenCode update changes that endpoint, the token stops updating and nothing else breaks. It is a TUI plugin, not a server plugin, because the OpenCode server is shared by every pane and only the TUI knows its `HERDR_PANE_ID`.

The same plugin reports the open session's subagents (all descendant sessions, including earlier turns) as tokens `sub1` .. `sub6`, `sub1_title` .. `sub6_title` and `sub_more`. `config/herdr/config.toml` sets `[ui.sidebar.agents.rows_by_agent]` for `opencode` (the usual rows plus one row per token), so they show as a tree under the OpenCode agent, two rows each. The first row has the state (`◐` working, `!` blocked on a permission or question, `✓` done, `✗` failed), the agent, the duration of its latest run (live while running, refreshed every 5 s) and the tokens processed (input + output + reasoning); the second row, dim, has the title. For example:

```text
├─ ✓ explore · 45s · 12K
│ │  Find the config loader
│ └─ ✓ general · 20s · 3K
│      Read the manifest
└─ ◐ general · 1m05s · 8K
     Update the playbook
```

At most 6 subagents plus `+N more` (15 of herdr's 16 rows per agent); blocked ones are never hidden. The tokens are cleared when the TUI leaves the session or closes. Rows are not clickable per subagent, and subagents are not herdr agents. Why it works this way: `docs/adr/0001-opencode-subagents-in-herdr-sidebar.md`.

## Verification

```sh
herdr --version     # reference: 0.9.5
cat ~/.config/herdr/config.toml
herdr integration status | grep opencode   # opencode: current (v13 or newer)
herdr agent list   # once an OpenCode session has replied, its agent shows a "context" token
herdr agent get <target>   # while a subagent runs, the opencode agent shows sub1 and sub1_title tokens
```

Report which method was used and the version.

## Rollback

- brew: `brew uninstall herdr`
- curl: `rm ~/.local/bin/herdr`
- Config: restore from `~/.setup-backup/<timestamp>/`.
- OpenCode integration: `herdr integration uninstall opencode` (removes its files and the `cli.json` entry; then remove the line from `config/opencode/cli.json` too, or `install.sh` will add it back).

## Notes

- Docs: https://herdr.dev
- herdr creates runtime files next to the config (`*.sock`, `*.log`, `session*.json`). They are not in the manifest and must stay out of the repo.
