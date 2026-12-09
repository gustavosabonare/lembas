# zsh + oh-my-zsh

## Goal

zsh is installed and set as the login shell, oh-my-zsh is installed in `~/.oh-my-zsh` with **no plugins**, and `~/.zshrc` is the one from this repo (`config/zsh/.zshrc`).

## Preconditions

- `git` and `curl` are installed (`bootstrap.sh` does this).
- Linux: Debian/Ubuntu with `apt`. macOS: Homebrew.

## Steps

1. **zsh.** Skip if `command -v zsh` succeeds.
   - Linux: `sudo apt-get install -y zsh`
   - macOS: zsh ships with the OS; skip.
2. **oh-my-zsh.** Skip if `~/.oh-my-zsh` exists. There is no apt/brew/npm package for it, so use the official installer (curl). Ask the user to confirm before piping a remote script to `sh`. The env vars stop the installer from starting zsh, switching the shell, or overwriting `~/.zshrc`:
   ```sh
   RUNZSH=no CHSH=no KEEP_ZSHRC=yes \
     sh -c "$(curl -fsSL https://raw.githubusercontent.com/ohmyzsh/ohmyzsh/master/tools/install.sh)"
   ```
3. **`.zshrc`.** From the repo root run `./install.sh --dry-run`, show the output to the user, then `./install.sh`. It backs up any existing `~/.zshrc` to `~/.setup-backup/<timestamp>/`.
4. **Login shell.** Show the user `chsh -s "$(command -v zsh)"` and run it only after they confirm (it asks for their password).

## Verification

```sh
zsh --version
test -d ~/.oh-my-zsh && echo ok
zsh -i -c 'echo $ZSH_THEME; echo ${#plugins[@]}'   # expect: robbyrussell, 0
```

Open a new terminal and check that the prompt is the oh-my-zsh `robbyrussell` prompt.

## Rollback

- `~/.zshrc`: restore the file from `~/.setup-backup/<timestamp>/`.
- oh-my-zsh: `rm -rf ~/.oh-my-zsh` (ask first).
- Login shell: `chsh -s /bin/bash`.

## Notes

- Machine-specific settings (extra `PATH`, nvm, work variables) go in `~/.zshrc.local`, which `.zshrc` sources and git ignores.
- Plugins are intentionally empty for now. To add one, edit `plugins=()` in `config/zsh/.zshrc` and install any external plugin first.
