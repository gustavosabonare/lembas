# AGENTS.md

This repo (lembas) is the source of truth for the owner's machine setup (Linux Debian/Ubuntu and macOS).
It is **agent-first**: you (the agent) drive installs and updates; the scripts are the deterministic tools you call. Read this file fully before doing anything.

You decide and explain. The scripts execute. Never reimplement what a script does (copying, backup, hashing) with ad-hoc commands.

## What the user may ask, and what to do

| The user says something like... | Follow |
|---|---|
| "set up this machine", "new machine" | `playbooks/new-machine.md` |
| "update the setup", "sync", "save my changes" | `playbooks/update.md` |
| "add X to my setup", "track this config", "install tool Y and keep it" | `playbooks/add-to-setup.md` |
| "install/fix zsh, opencode, herdr" | the tool playbook below |

Do nothing on your own initiative. Never check for drift, update or install unless the user asked.

## Layout

| Path | Purpose |
|---|---|
| `bootstrap.sh` | Run by a human on a new machine: git, curl, opencode, then `install.sh`. |
| `install.sh` | repo -> machine. Copies files from `manifest`, backs up to `~/.lembas-backup/<ts>/`. `--dry-run` previews, `--only <repo path>` limits it to one entry. |
| `update.sh` | machine -> repo. `--plan` (read-only report), `--yes [--only <repo path>]` (apply). Never copies conflicts. |
| `manifest` | `<repo path>  <machine path>` pairs, one per line. An entry ending in `/` is a whole directory. |
| `config/` | Files copied by the manifest, grouped by tool. |
| `skills/` | Agent skills, copied to `~/.agents/skills/`. Own and third-party skills are both kept as files; origins of third-party ones are in `config/agents/skill-lock.json`. |
| `agents/` | opencode subagents (Markdown files with frontmatter), copied to `~/.config/opencode/agents/`. |
| `playbooks/` | Step-by-step instructions for you. |
| `docs/adr/` | Architecture decision records: why things are done a non-obvious way. |
| `lib/common.sh` | Shared shell helpers. |
| `.out-of-scope/` | The owner's notes (for example `research/`). **Out of scope**: do not read, search or use them unless the user explicitly asks. Hidden from search tools by `.ignore`. |

Files are **copied**, never symlinked.

## Tool playbooks

| Playbook | Use it to |
|---|---|
| `playbooks/zsh-oh-my-zsh.md` | Install zsh, oh-my-zsh and zsh-autosuggestions. |
| `playbooks/node-nvm.md` | Install nvm, the Node LTS and pnpm. Run it before opencode. |
| `playbooks/opencode.md` | Install, verify and version-check opencode. |
| `playbooks/herdr.md` | Install and verify herdr, its OpenCode integration, the subagents panel plugin and the TTT editor plugin. |
| `playbooks/herdr-resurrect.md` | Install the herdr-resurrect plugin (session snapshots and restore). Run it after herdr and Node. |
| `playbooks/browser-mcps.md` | Set up the opencode MCP servers (Context7, Playwright, Chrome DevTools) and Playwright's Chromium. Run it after opencode. |
| `playbooks/terminal-font.md` | Install JetBrainsMono Nerd Font and set it, at size 10, in the terminal emulator, whatever terminal it is. |
| `playbooks/_template.md` | Copy this when adding a new tool playbook. |

## Rules (apply to every flow and playbook)

1. **Install order: apt/brew -> npm -> curl.** Use the first method that works and gives the right version. A playbook may document an exception with its reason (for example nvm, whose Homebrew formula is unsupported). Report the method and resulting version.
2. **Back up before changing.** Use the scripts (they back up) or copy the file to `~/.lembas-backup/<timestamp>/` yourself before touching anything outside the repo.
3. **Show the plan, then wait for confirmation** before any destructive or hard-to-reverse action: overwriting files, `chsh`, `sudo`, removing packages, piping a remote script to a shell. For files, the plan is `./install.sh --dry-run` or `./update.sh --plan`.
4. **Git**: you may create local commits after the user approved the change. **Never `git push`** (or anything else that leaves the machine) unless the user explicitly asks for it. Never rewrite history or force anything.
5. **Never read, print, copy or commit secrets**: `.env*`, `*.key`, `*.pem`, `id_*`, `.credentials.json`, `service.json`, anything under `~/.ssh`, `~/.aws`, `~/.azure`. If a step needs a credential or a login, stop and ask the user to do it.
6. **Machine-specific things stay out of the repo.** They go in `~/.zshrc.local` or similar, never in `config/`.
7. **Idempotent**: check whether a tool is already installed (and at what version) before installing it.
8. **Verify** with the playbook's verification step and report the real output. If it fails, say so; do not claim success.
9. **No agent-specific assumptions**: instructions here must work for any agent. Do not rely on one agent's features.
10. **Shell scripts are bash.** Use the `.sh` extension and `#!/usr/bin/env bash`, run them with `bash`, and keep them compatible with bash 3.2 (the version macOS ships). On Windows, use Git Bash. The exception is a script that another tool launches with an explicit `sh` (`conversation.sh`, `run-node.sh`, `mcp-browser.sh`): it stays POSIX `sh`.

## Language

Everything in this repo is written in English: docs, playbooks, comments, file names.
