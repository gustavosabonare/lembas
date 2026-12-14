# Terminal font

## Goal

The terminal emulator the user runs on this machine uses **JetBrainsMono Nerd Font** at size **10** (points) in every profile. This is a preference, not a tool install, and it applies to whatever terminal the user has.

Why this font: it is the most downloaded Nerd Font and the most installed font cask on Homebrew, and the Nerd Font patch adds the icons that prompts and TUIs (herdr, opencode, Powerlevel10k) draw.

## Preconditions

- Ask the user which terminal they use. Do not guess: `TERM_PROGRAM` is overwritten by multiplexers (herdr, tmux), and several terminals may be installed side by side.
- Fonts are installed where the terminal **renders**, not where the shell runs. On WSL with Windows Terminal (or WezTerm on Windows), install the font on Windows, not inside Linux.
- Find the terminal's config file (table below) and check whether it already sets the font face and size. If both are already right and the font is installed, there is nothing to do.

## Steps

### 1. Install the font (idempotent: check first)

Use the latest release from <https://github.com/ryanoasis/nerd-fonts/releases> (it was `v3.5.1` when this was written). Install only the `JetBrainsMonoNerdFont-*.ttf` files; skip the `NerdFontMono-*` and `NerdFontPropo-*` variants.

| OS | Check | Install |
|---|---|---|
| macOS | `brew list --cask font-jetbrains-mono-nerd-font` | `brew install --cask font-jetbrains-mono-nerd-font` |
| Linux (Debian/Ubuntu) | `fc-list \| grep -i "JetBrainsMono Nerd"` | apt only ships `fonts-jetbrains-mono`, without the Nerd icons, so use the official zip: download `JetBrainsMono.zip` to a temp dir, unzip `JetBrainsMonoNerdFont-*.ttf` into `~/.local/share/fonts/JetBrainsMonoNerdFont/`, then `fc-cache -f`. |
| Windows (incl. from WSL) | `ls /mnt/c/Users/<user>/AppData/Local/Microsoft/Windows/Fonts \| grep JetBrainsMonoNerdFont` | Per-user, no admin: unzip the official zip, copy `JetBrainsMonoNerdFont-*.ttf` to `%LOCALAPPDATA%\Microsoft\Windows\Fonts\`, and register each file in `HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts` with `New-ItemProperty -Name '<full name> (TrueType)' -Value '<full path to .ttf>' -PropertyType String -Force` (run through `powershell.exe` from WSL). |

Exception to the apt/brew -> npm -> curl order on Windows: `winget` has `DEVCOM.JetBrainsMonoNerdFont`, but it is a third-party MSI, lags behind the official release, and installs machine-wide (needs admin). The official zip, installed per-user, is preferred.

### 2. Set face and size

1. **Back up** the config file to `~/.lembas-backup/<timestamp>/<terminal>/` before editing. On WSL, Windows files are under `/mnt/c/Users/<user>/...`.
2. **Show the plan** (file, current values, new values) and wait for confirmation.
3. **Set the face and size** with the smallest possible edit. Change only these and leave the rest of the file as it is.

| Terminal | Config file | Setting |
|---|---|---|
| Windows Terminal | `%LOCALAPPDATA%\Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json` | `"profiles": { "defaults": { "font": { "face": "JetBrainsMono Nerd Font", "size": 10 } } }`. A profile with its own `font` overrides the default, so check the profiles in `list` too. |
| WezTerm | `~/.wezterm.lua` (on Windows: `%USERPROFILE%\.wezterm.lua`) | `config.font = wezterm.font 'JetBrainsMono Nerd Font'` and `config.font_size = 10.0` before `return config` |
| kitty | `~/.config/kitty/kitty.conf` | `font_family JetBrainsMono Nerd Font` and `font_size 10.0` |
| Alacritty | `~/.config/alacritty/alacritty.toml` | `[font]` table: `normal = { family = "JetBrainsMono Nerd Font" }`, `size = 10.0` |
| Ghostty | `~/.config/ghostty/config` | `font-family = JetBrainsMono Nerd Font` and `font-size = 10` |
| GNOME Terminal | dconf profile (no file) | Preferences > profile > Text: turn off "system font" and pick `JetBrainsMono Nerd Font` 10, or use `gsettings` on the profile's `font` key (`'JetBrainsMono Nerd Font 10'`) |
| macOS Terminal / iTerm2 | app preferences (no file) | Ask the user to change it by hand: Settings > Profiles > Text > Font |

For a terminal that is not in the table, look up its font options in the official docs, then add a row here.

4. Most terminals reload their config on their own. If the font does not change, ask the user to restart the terminal (a newly installed font is often only picked up after a restart).

## Verification

- Font installed: `fc-list | grep -i "JetBrainsMono Nerd"` (Linux/macOS), or on Windows `powershell.exe -NoProfile -Command "Get-ItemProperty 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts'" | grep -i JetBrainsMono`.
- Read the setting back. For JSON files, parse it, for example `python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['profiles']['defaults'])" <settings.json>`, which should print `{'font': {'face': 'JetBrainsMono Nerd Font', 'size': 10}}`.
- Ask the user to confirm on screen that the font changed and that Nerd icons render (for example `echo -e '  '` shows a powerline arrow, a house and a git branch, not boxes). You cannot see it yourself.

## Rollback

- Config: restore the file from `~/.lembas-backup/<timestamp>/<terminal>/`. For dconf or app preferences, set the old values back the same way they were changed.
- Font: `brew uninstall --cask font-jetbrains-mono-nerd-font` (macOS); remove `~/.local/share/fonts/JetBrainsMonoNerdFont/` and `fc-cache -f` (Linux); on Windows remove the `JetBrainsMono NF *` values from the HKCU Fonts key and delete the `.ttf` files from `%LOCALAPPDATA%\Microsoft\Windows\Fonts\`.

## Notes

- Why this is a playbook and not a manifest entry: terminal config files hold machine-specific things (Windows user paths, profile GUIDs, installed shells), and on WSL they live outside `~`.
- Font names: fontconfig and DirectWrite see the family `JetBrainsMono Nerd Font`; legacy GDI lists it as `JetBrainsMono NF` (the Windows name length limit). If a terminal does not find the first name, try the second.
- Points do not look the same everywhere. 10 was picked on Windows (WSL, Windows Terminal) after 12 (the default) felt too large and 9 too small. On macOS or a HiDPI Linux screen, ask the user whether 10 looks right before treating it as done.
