# Terminal font size

## Goal

The terminal emulator the user runs on this machine uses font size **10** (points) in every profile. This is a preference, not a tool install, and it applies to whatever terminal the user has.

## Preconditions

- Ask the user which terminal they use. Do not guess: `TERM_PROGRAM` is overwritten by multiplexers (herdr, tmux), and several terminals may be installed side by side.
- Find the terminal's config file (table below) and check whether it already sets a font size. If it already says 10, there is nothing to do.

## Steps

1. **Back up** the config file to `~/.setup-backup/<timestamp>/<terminal>/` before editing. On WSL, Windows files are under `/mnt/c/Users/<user>/...`.
2. **Show the plan** (file, current value, new value) and wait for confirmation.
3. **Set the size to 10** with the smallest possible edit. Change only the font size and leave the rest of the file as it is.

| Terminal | Config file | Setting |
|---|---|---|
| Windows Terminal | `%LOCALAPPDATA%\Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json` | `"profiles": { "defaults": { "font": { "size": 10 } } }`. A profile with its own `font.size` overrides the default, so check the profiles in `list` too. |
| WezTerm | `~/.wezterm.lua` (on Windows: `%USERPROFILE%\.wezterm.lua`) | `config.font_size = 10.0` before `return config` |
| kitty | `~/.config/kitty/kitty.conf` | `font_size 10.0` |
| Alacritty | `~/.config/alacritty/alacritty.toml` | `[font]` table, `size = 10.0` |
| Ghostty | `~/.config/ghostty/config` | `font-size = 10` |
| GNOME Terminal | dconf profile (no file) | Preferences > profile > Text: turn off "system font" and pick size 10, or use `gsettings` on the profile's `font` key |
| macOS Terminal / iTerm2 | app preferences (no file) | Ask the user to change it by hand: Settings > Profiles > Text > Font |

For a terminal that is not in the table, look up its font size option in the official docs, then add a row here.

4. Most terminals reload their config on their own. If the size does not change, ask the user to restart the terminal.

## Verification

- Read the setting back. For JSON files, parse it, for example `python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['profiles']['defaults'])" <settings.json>`, which should print `{'font': {'size': 10}}`.
- Ask the user to confirm that the size looks right on screen. You cannot see it yourself.

## Rollback

Restore the file from `~/.setup-backup/<timestamp>/<terminal>/`. For dconf or app preferences, set the old size back the same way it was changed.

## Notes

- Why this is a playbook and not a manifest entry: terminal config files hold machine-specific things (Windows user paths, profile GUIDs, installed shells), and on WSL they live outside `~`.
- Points do not look the same everywhere. 10 was picked on Windows (WSL, Windows Terminal) after 12 (the default) felt too large and 9 too small. On macOS or a HiDPI Linux screen, ask the user whether 10 looks right before treating it as done.
