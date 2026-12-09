# MCP servers for opencode (Context7, Playwright, Chrome DevTools)

## Goal

opencode has three global MCP servers that connect: `context7` (library docs), `playwright` (browser automation) and `chrome-devtools` (inspect pages, console, network, performance). Both browser servers drive Playwright's Chromium, so no system Chrome is needed.

## Preconditions

- `playbooks/node-nvm.md` is done: the nvm default is the current LTS. `chrome-devtools-mcp` needs Node `^20.19`, `^22.12` or `>=23` (check with `npm view chrome-devtools-mcp engines`).
- `playbooks/opencode.md` is done.

## Steps

1. **Config files.** `config/opencode/opencode.jsonc` (the servers) and `config/opencode/mcp-browser.sh` (the launcher for the two browser servers) are in the `manifest`. From the repo root: `./install.sh --dry-run --only config/opencode/opencode.jsonc --only config/opencode/mcp-browser.sh`, show the output, then run it without `--dry-run` (or run a full `./install.sh` on a new machine). If `~/.config/opencode/opencode.json(c)` already exists with other settings, merge by hand instead of overwriting, and ask.
2. **Chromium.** Skip if `ls ~/.cache/ms-playwright/chromium-*` shows the build for the pinned version. Install it with the same Playwright that the MCP server uses, so the browser revision matches (keep the version in sync with `PLAYWRIGHT_MCP` in `mcp-browser.sh`):
   ```sh
   . ~/.nvm/nvm.sh && nvm use default
   npx -y -p @playwright/mcp@0.0.86 playwright install chromium
   ```
   - **Ubuntu 20.04**: Playwright refuses with `does not support chromium on ubuntu20.04-x64`. The generic Linux build still runs there (tested on 20.04 with glibc 2.31), so force the platform for the download only: prefix the command with `PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=ubuntu22.04-x64`. Then check that `ldd ~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome | grep 'not found'` prints nothing.
   - **Missing system libraries** (other distros): `npx -y -p @playwright/mcp@0.0.86 playwright install-deps chromium` uses apt and needs sudo. Ask first.
   - **macOS**: `mcp-browser.sh` only looks for the Linux Chromium path, so `chrome-devtools` falls back to the installed Google Chrome. Install Chrome (`brew install --cask google-chrome`) or point `--executablePath` at another browser.
3. **Context7** needs nothing else. It works without an API key, with rate limits. For higher limits, create a key at https://context7.com and ask the user to export `CONTEXT7_API_KEY` in `~/.zshrc.local`, then add `"oauth": false` and `"headers": { "CONTEXT7_API_KEY": "{env:CONTEXT7_API_KEY}" }` to the server. Never write the key into the repo.

## Verification

```sh
opencode mcp list     # context7, playwright and chrome-devtools: connected
```

Then ask the agent to open https://example.com with each browser server and report the page title ("Example Domain").

## Rollback

- Servers: remove them from `~/.config/opencode/opencode.jsonc` (and `config/opencode/opencode.jsonc` plus the `manifest` lines in the repo), or set `"disabled": true` to keep them configured but disconnected.
- Chromium: `rm -rf ~/.cache/ms-playwright`.
- Launcher: `rm ~/.config/opencode/mcp-browser.sh`.

## Notes

- **Why a launcher script.** The opencode service keeps the PATH it was started with, which can point at an old Node. `mcp-browser.sh` loads the nvm default Node, finds Playwright's Chromium for `chrome-devtools`, and adds `--no-sandbox` only when running as root (Chrome does not start as root otherwise). It writes nothing to stdout, which is the MCP channel.
- **Headless and isolated.** Both servers run `--headless` (no window) and `--isolated` (temporary profile, so two projects can each run one without fighting over a profile lock; no logins persist between sessions). Remove `--headless` in `mcp-browser.sh` to watch the browser (needs a display: WSLg on Windows).
- **`.playwright-mcp/`.** The Playwright server saves page snapshots in `.playwright-mcp/` in the project directory. Add it to the project's `.gitignore`.
- **Usage statistics.** `chrome-devtools-mcp` sends usage statistics to Google by default, and performance tools may send trace URLs to the CrUX API. Opt out with `--no-usage-statistics` and `--no-performance-crux` in `mcp-browser.sh`.
- **Context cost.** Playwright exposes about 25 tools and Chrome DevTools about 37. With opencode's default Code Mode they do not fill the prompt, but disable a server you do not use.
- Docs: https://opencode.ai/docs/mcp-servers, https://github.com/microsoft/playwright-mcp, https://github.com/ChromeDevTools/chrome-devtools-mcp, https://github.com/upstash/context7
