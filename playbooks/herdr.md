# herdr

## Goal

herdr (terminal workspace manager for AI coding agents) is installed, on `PATH`, and configured with `config/herdr/config.toml` (theme `orng`: vesper base with orng colors, system notifications, onboarding off), with the OpenCode integration and the repo's subagents panel plugin.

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

The repo adds its own OpenCode TUI plugin, `config/opencode/herdr-context/` (registered as `"./herdr-context"` in `cli.json`). It reports the session's context usage (for example `96K/1M 10%`) to herdr as the pane metadata token `context`, and `config/herdr/config.toml` shows it as `$context` on the Agents sidebar row. It reads the experimental OpenCode endpoint `GET /api/experimental/session/:id/context/usage`; if an OpenCode update changes that endpoint, the token stops updating and nothing else breaks. It is a TUI plugin, not a server plugin, because the OpenCode server is shared by every pane and only the TUI knows its `HERDR_PANE_ID`. It also listens on a per-pane Unix socket, `${XDG_RUNTIME_DIR:-/tmp}/opencode-nav-<pane>.sock` (mode 0600), which the subagents panel uses to make that TUI open a session. At startup it clears, once, the `sub*` tokens left by the former sidebar subagent rows.

Then link the subagents panel plugin, once per machine. `install.sh` copies it to `~/.config/herdr/subagents-panel/`, but herdr only loads it after it is registered in `~/.config/herdr/plugins.json` (machine state, not tracked). Skip if `herdr plugin list` already shows `subagents-panel`; otherwise run `herdr plugin link ~/.config/herdr/subagents-panel`. Needs Node (`playbooks/node-nvm.md`); `run-node.sh` finds it on `PATH` or under `~/.nvm`.

Then install the TTT editor plugin, once per machine (skip if `herdr plugin list` already shows `ttt.editor`): ask the user to confirm, then `herdr plugin install eugenioenko/ttt/herdr-plugin --yes`. Its build step downloads the `ttt` binary to `~/.local/bin`. `prefix+t` (in `config/herdr/config.toml`) opens it in a new tab at the active worktree. Needs herdr 0.7.0 or newer. The binding is a `plugin_action` (`ttt.editor.open`), not `type = "shell"`: herdr runs shell bindings with `/bin/sh -lc`, which dies on WSL when `/etc/profile` hits the Windows `PATH` (`export: (x86)/Common: bad variable name`), so such bindings do nothing there. Verify with `ttt --version` (reference: v1.14.0).

### Subagents panel

`prefix+a` (`[[keys.command]]` with `type = "plugin_action"`, `command = "subagents-panel.toggle"` in `config/herdr/config.toml`) opens a panel on the far right of the tab (about 20% of the tab width, split off the pane on the right edge, since herdr cannot split the tab root), or closes it. It shows every OpenCode pane of its tab, one group per parent agent in pane order. It opens in **tree view** (the default): the parent itself is the root of its subagent tree, drawn as one line with no border — a `▸`/`▾` marker, its status icon, its bold agent name (orange for the last focused pane, yellow when it waits for you; truncated with `…` when tight) and, right-aligned, `<tokens> · <run time>` such as `62K · 2m14s` (tokens are the ones currently in its context window; dropped first when space is tight, the run time — the running turn's time, ticking live, or the last finished turn's time while idle, absent before the first turn — is always kept). The root starts collapsed; expanding it (click its marker; there is no keyboard shortcut for it, since the keyboard cursor only moves over subagents) shows, indented under it so a `│` keeps running past it down to its first subagent: the short model label and variant (like `claude-opus:high`, muted, truncated with `…`, no line when the session has no model), the session title, then the context usage bar with `<current tokens>/<context limit>`. Its subagents hang under it with box-drawing connectors (`├─`, `└─`, `│`), one line per subagent: a `▸`/`▾` marker, its status icon, its bold agent name (truncated with `…` when tight) and, right-aligned, `<tokens> · <run time>` such as `96K · 2m14s` (tokens are the ones currently in the subagent's context window, the same number the context bar shows; dropped first when space is tight, the run time is always kept). Subagents start collapsed (`▸`); expanding one (`▾`) shows, indented under it so the tree's `│` keeps running past it: the short model label and variant, the title (up to 2 lines), while it runs a spinner with the current tool activity, then the context usage bar with `<current tokens>/<context limit>` such as `96K/200K` to its right (the bar shrinks to fit; the limit is dropped, then the whole bar, as space gets tight). When a parent has no subagents (or all are hidden), a muted line under it says so (`No subagents yet` or `No active subagents · h shows N inactive`). `t`, or the header button next to it (a small tree icon / grid icon — Nerd Font `nf-md-file_tree` / `nf-md-view_agenda`, or `≡` / `▦` in plain mode), switches to **card view**: here the parent is drawn as a rounded outer card instead: its status icon and agent name on its top border (border and name orange for the last focused pane, yellow border when it waits for you; the name is bold and truncated with `…` when tight), plus right-aligned plain elapsed time such as `42s`, `3m12s` or `1h05m` when space allows (omitted before truncating the name); inside the card, the short model label and variant, then its session title, then its context usage bar, then its subagents as one rounded card each (nested subagents indented) instead of tree rows: status icon, bold agent name (truncated with `…` when tight) and, right-aligned on the top border, `<tokens> · <run time>` such as `13K · 35s` (here the tokens are the session's own cumulative usage, not the context window; dropped first when space is tight, the time is always kept), the short model label and variant as the first line inside the card, the title (up to 2 lines), the spinner and tool activity while running, then the context usage bar with the tokens currently in context (compact, like `96K`) to its right on the same line (dropped under 6 cells of bar). Neither view is persisted; the panel always opens in tree view. The header counts subagents per status across all groups (and shows `N agents` when there are several); the subagent a parent agent's TUI shows now is drawn as selected (orange, highlighted background; one per parent, polled every second through the nav socket with `{"current":true}`, so navigation done in the TUI itself shows too), the keyboard cursor has a light border or highlight (only after moving it with the keys, not after a click or the mouse wheel), one waiting for you a yellow one. Colors are the opencode "orng" palette on the herdr theme (`THEME` in `model.js`, keep it in sync with `[theme.custom]`). Icons need JetBrainsMono Nerd Font (`playbooks/terminal-font.md`); set `SUBAGENTS_PANEL_ICONS=plain` in the environment herdr starts with for plain Unicode (the tree connectors and `▸`/`▾` markers are plain Unicode either way). Data comes from `opencode api` (snapshot plus live event stream from the shared background service); herdr data from its socket and CLI.

- `↑`/`↓`, `j`/`k`: move the selection. `PageUp`/`PageDown` move it by ten. When no subagent is listed (all inactive ones hidden), they scroll the panel by one line (ten for the page keys) instead.
- Mouse wheel: scrolls the panel three lines per notch, independent of the selection, also with all inactive hidden. Moving the selection with the keys scrolls it back into view.
- `t` or click the header button (the tree / grid icon): switch between tree view and card view, in memory only.
- In tree view: `Space`, `→`/`←`, or click a row's `▸`/`▾` marker: expand or collapse the selected subagent's detail lines (`→` always expands, `←` always collapses, `Space` toggles). The tree structure itself (and `h`'s inactive filter) stays the same in both views; this only shows or hides a node's details. A group's root has the same `▸`/`▾` marker; clicking it expands or collapses the root's own detail lines the same way, but only by click, not from the keyboard.
- Click on a group's root (its tree line outside the marker in tree view, its outer card in card view): focus that agent's pane.
- Click (on a tree row outside the marker, or on a card) or `Enter`: make the subagent's parent OpenCode TUI show it, through the parent's nav socket (served by `config/opencode/herdr-context/`). Clicking it again while the parent shows it brings the parent back to its root session (the panel asks the TUI which session it shows with `{"current":true}`). If the parent is in another workspace, this also switches to that workspace and focuses the parent's pane, so the TUI showing the subagent is in front of you.
- `p`: open the subagent's conversation (`opencode --session <id>`) in a single conversation pane, opened below the parent agent's pane. Selecting another subagent of the same parent reuses that pane: its OpenCode TUI switches to the new session through a nav socket named by `OPENCODE_NAV_ID`; if the TUI does not answer, the pane is closed and reopened. A subagent of another parent closes it and opens a new one below that parent; if that parent is in another workspace, that workspace is focused first.
- `h` or click the header button (`inactive` / `N hidden`): hide or show the inactive (done and failed) subagents. Ancestors of a running or blocked subagent stay visible. Inactive subagents start hidden; this is not persisted.
- `q`: close the panel. Closing it also closes the conversation panes it opened.

The panel also opens by itself in every new workspace, including those made by `herdr worktree create` / `worktree open` (when it opens a new workspace): the manifest has an `[[events]]` hook on `workspace.created` that runs `auto-open.js`. It targets the new workspace's active tab (from the event JSON, not the focused tab), retries up to 10 times 300 ms apart until the tab's panes are listed, does nothing if a panel already exists (it never closes one), and does not take focus. New tabs in an existing workspace do not get it (to add that, add a `tab.created` hook with the same command, and handle the tab id from `tab.tab_id`). Check the hook after linking: `herdr plugin list` must show no warning for `subagents-panel`; hook output is in `herdr plugin log list`.

Worktree groups: when the panel's workspace belongs to a worktree group (same `worktree.repo_key` in `herdr workspace list`: the primary checkout workspace plus the workspaces of its linked worktrees, from `herdr worktree create`), the panel also shows the OpenCode panes of every other workspace of the group, in all their tabs. Its own tab comes first, then the other workspaces in workspace order; the first group of each other workspace is preceded by a muted heading line ` ╌ <workspace label>`. This works the same from the primary workspace and from a linked one. The header counts, live updates, click/`Enter`, `p` (the conversation pane opens below that parent, in its own workspace) and the inactive filter work for those groups too. Clicking or `Enter` on a subagent of another workspace's parent, and clicking that parent's root, focuses that workspace and its parent pane; groups of the panel's own workspace keep the focus where it is (root clicks still focus the parent's pane). Workspaces opening or closing are picked up by the 10-second pane refresh (and at once when a new OpenCode pane reports itself). A workspace without a group behaves as before. To see the grouped view without a plugin pane: `node ~/.config/herdr/subagents-panel/panel.js --workspace <workspace id> [--tab <tab id>] [--width N] [--color]` (needs the live herdr session).

Why a plugin pane and not sidebar rows: `docs/adr/0002-opencode-subagents-panel-as-herdr-plugin.md`.

## Verification

```sh
herdr --version     # reference: 0.9.5
cat ~/.config/herdr/config.toml
herdr integration status | grep opencode   # opencode: current (v13 or newer)
herdr agent list   # once an OpenCode session has replied, its agent shows a "context" token
herdr plugin list | grep subagents-panel   # subagents-panel ... enabled
node ~/.config/herdr/subagents-panel/panel.js --snapshot <root session id> [--color]   # prints the subagent cards once (no herdr needed)
node ~/.config/herdr/subagents-panel/panel.js --workspace <workspace id>   # grouped view of a worktree group, once
bash scripts/check-palette.sh   # run from the repo root: panel colors in model.js match [theme.custom] in config.toml (exit 0)
```

Then press `prefix+a` in a tab with an OpenCode pane: the panel opens on the right; press it again (or `q`) to close it.

Report which method was used and the version.

## Rollback

- brew: `brew uninstall herdr`
- curl: `rm ~/.local/bin/herdr`
- Config: restore from `~/.lembas-backup/<timestamp>/`.
- OpenCode integration: `herdr integration uninstall opencode` (removes its files and the `cli.json` entry; then remove the line from `config/opencode/cli.json` too, or `install.sh` will add it back).
- TTT editor: `herdr plugin uninstall ttt.editor`, `rm ~/.local/bin/ttt`, and remove the `prefix+t` binding from `config/herdr/config.toml`.
- Subagents panel: `herdr plugin unlink subagents-panel`; to keep it off, also remove its `manifest` line and the `prefix+a` binding from `config/herdr/config.toml`.

## Notes

- Docs: https://herdr.dev
- herdr creates runtime files next to the config (`*.sock`, `*.log`, `session*.json`). They are not in the manifest and must stay out of the repo.
