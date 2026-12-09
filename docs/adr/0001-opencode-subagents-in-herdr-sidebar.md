# OpenCode subagents as metadata tokens in the herdr Agents sidebar

OpenCode subagents are shown in herdr's Agents sidebar as pane metadata tokens (`sub1` .. `sub6` and `sub1_title` .. `sub6_title`, two rows per subagent, plus `sub_more`) rendered as extra rows of the parent `opencode` agent via `rows_by_agent`, and the tokens are emitted by the repo's existing TUI plugin `config/opencode/herdr-context/`. herdr TUI plugins cannot draw sidebar UI, so configurable token rows are the only way to nest them; and the OpenCode V2 server is shared by every pane, so only the TUI knows its `HERDR_PANE_ID` and can report to the right pane. Each subagent takes two rows because the narrow sidebar truncates a single long row, which cut off the title.

## Considered Options

- **One pane per subagent** ([gustavocaiano/opencode-herdr](https://github.com/gustavocaiano/opencode-herdr)): built for OpenCode 1.x (`opencode attach`, `--port`), and it is a server plugin, so under the shared V2 server it reports to the wrong pane. The npm package `opencode-herdr` is a different project ([VicenteOlmos/opencode-herdr](https://github.com/VicenteOlmos/opencode-herdr)). Extra panes also clutter the layout.
- **Transcript streaming tab** ([pararang/herdr-subagent-streamer](https://github.com/pararang/herdr-subagent-streamer)): reads OpenCode's internal SQLite database and opens a separate tab, not a sidebar view.
- **[treemiddle/herdr-spaces-tree](https://github.com/treemiddle/herdr-spaces-tree)**: the desired UX, but it is a mod for the Herdr desktop app, not available in the herdr TUI.
