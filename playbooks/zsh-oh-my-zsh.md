# zsh + oh-my-zsh

## Goal

zsh is installed and set as the login shell, oh-my-zsh is installed in `~/.oh-my-zsh` with an empty `plugins=()` list, `zsh-autosuggestions` is installed and loaded, and `~/.zshrc` is the one from this repo (`config/zsh/.zshrc`).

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
3. **zsh-autosuggestions.** Skip if it is already present in any of: `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions`, `$(brew --prefix)/share/zsh-autosuggestions`, `/usr/share/zsh-autosuggestions`. `config/zsh/.zshrc` loads it from whichever exists. Install order:
   1. **apt/brew**: Linux `sudo apt-get install -y zsh-autosuggestions` (Ubuntu 20.04 has 0.6.4); macOS `brew install zsh-autosuggestions` (0.7.1). Report the version.
   2. **npm**: not an option, there is no package.
   3. **git clone** (official oh-my-zsh method, last resort, for when apt/brew lack it or you need the newest version):
      ```sh
      git clone https://github.com/zsh-users/zsh-autosuggestions \
        "${ZSH_CUSTOM:-$HOME/.oh-my-zsh/custom}/plugins/zsh-autosuggestions"
      ```
4. **`.zshrc`.** From the repo root run `./install.sh --dry-run`, show the output to the user, then `./install.sh`. It backs up any existing `~/.zshrc` to `~/.lembas-backup/<timestamp>/`.
5. **Login shell.** Show the user `chsh -s "$(command -v zsh)"` and run it only after they confirm (it asks for their password).

## Verification

```sh
zsh --version
test -d ~/.oh-my-zsh && echo ok
zsh -i -c 'echo $ZSH_THEME; echo ${#plugins[@]}; whence -w _zsh_autosuggest_start'
# expect: orng, 0, "_zsh_autosuggest_start: function"
```

Open a new terminal and check that the prompt is the custom `orng` oh-my-zsh prompt (orange arrow, directory and git branch).

## Rollback

- `~/.zshrc`: restore the file from `~/.lembas-backup/<timestamp>/`.
- oh-my-zsh: `rm -rf ~/.oh-my-zsh` (ask first).
- Login shell: `chsh -s /bin/bash`.

## Notes

- Machine-specific settings (extra `PATH`, work variables) go in `~/.zshrc.local`, which `.zshrc` sources and git ignores.
- `plugins=()` is intentionally empty. `zsh-autosuggestions` is not listed there: it is sourced by a small block after oh-my-zsh, so it works whether it was installed by apt, brew or git clone.
- To add another plugin, install it first, then use the `add-to-setup` flow.
