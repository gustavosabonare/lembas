# setup

Personal machine setup (private repo). Linux (Debian/Ubuntu) and macOS.

The repo is the source of truth. Files are copied (not symlinked) between the repo and the machine. Anything that varies by OS or version is done by an agent following `playbooks/`.

## New machine

1. Get access to this private repo: run `gh auth login` (https) or set up an SSH key.
2. Clone it:
   ```sh
   git clone https://github.com/gustavosabonare/tool-box.git ~/tool-box
   ```
3. Run the base setup (git, curl, opencode, then your files):
   ```sh
   cd ~/tool-box && ./bootstrap.sh
   ```
4. Open the repo with an agent (`opencode`) and ask it to run the playbooks listed in `AGENTS.md`: zsh + oh-my-zsh, Node (nvm), herdr, the herdr-resurrect plugin, the opencode version check, the opencode MCP servers, and the terminal font (JetBrainsMono Nerd Font, size 10).
5. Log in by hand where needed (credentials are never stored here): opencode (start it and follow the login flow), `gh auth login`, SSH keys.

macOS needs Homebrew first (https://brew.sh). On Linux, `bootstrap.sh` uses `apt`. The scripts are bash; on Windows, run them from Git Bash.

## Daily use

This repo is agent-first: open it with an agent and say what you want. The agent follows `AGENTS.md` and the playbooks, and calls the scripts. It never pushes and never acts on its own.

| Say | Playbook |
|---|---|
| "Set up this machine" | `playbooks/new-machine.md` |
| "Update the setup" | `playbooks/update.md` |
| "Add X to my setup" | `playbooks/add-to-setup.md` |

Without an agent (servers, no login), the scripts work on their own:

| I want to... | Do |
|---|---|
| Apply the repo to this machine | `./install.sh` (`--dry-run` to preview) |
| See what differs | `./update.sh --plan` |
| Save changes I made on this machine | `./update.sh`, review the diff, then commit |
| Track a new file | Put it under `config/<tool>/`, add a line to `manifest`, `./install.sh` |

`install.sh` backs up anything it overwrites to `~/.setup-backup/<timestamp>/`. `update.sh` skips and warns if both the repo and the machine changed since the last sync.

## What is tracked

| Module | Repo | Machine |
|---|---|---|
| zsh + oh-my-zsh + zsh-autosuggestions + `proj` alias | `config/zsh/.zshrc` | `~/.zshrc` |
| opencode | `config/opencode/cli.json` | `~/.config/opencode/cli.json` |
| opencode MCP servers (Context7, Playwright, Chrome DevTools) | `config/opencode/opencode.jsonc`, `config/opencode/mcp-browser.sh` | `~/.config/opencode/` (same names) |
| herdr | `config/herdr/config.toml` | `~/.config/herdr/config.toml` |
| herdr subagents panel plugin (`prefix+a`) | `config/herdr/subagents-panel/` | `~/.config/herdr/subagents-panel/` |
| opencode TUI plugin for herdr (`$context`, nav socket) | `config/opencode/herdr-context/` | `~/.config/opencode/herdr-context/` |
| opencode subagents (`comment-sicko`) | `agents/` | `~/.config/opencode/agents/` |
| agent skills (18) | `skills/` | `~/.agents/skills/` |
| skill origins (third-party) | `config/agents/skill-lock.json` | `~/.agents/.skill-lock.json` |

Terminal font (JetBrainsMono Nerd Font, size 10, any terminal) is not a file in the manifest. It is applied by `playbooks/terminal-font.md`, because terminal config files are machine-specific.

Machine-specific shell settings go in `~/.zshrc.local` (not versioned). `proj <name>` jumps to `$PROJ_DIR/<name>` (default `~/Projetos`, with tab completion); set `PROJ_DIR` there, for example `export PROJ_DIR=/mnt/e/Projetos`.

## Secrets

None in this repo, not even encrypted. `.gitignore` blocks `.env*`, keys, `.credentials.json`, `service.json` and `.zshrc.local`.

## Install order

apt/brew -> npm -> curl, always checking that the resulting version is the expected one. Details in `AGENTS.md`.
