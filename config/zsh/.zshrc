# Managed by the lembas repo (manifest: config/zsh/.zshrc -> ~/.zshrc).
# Machine-specific settings go in ~/.zshrc.local, which is never versioned.

# Homebrew (macOS and Linuxbrew), if present
for brew_bin in /opt/homebrew/bin/brew /home/linuxbrew/.linuxbrew/bin/brew /usr/local/bin/brew; do
  if [ -x "$brew_bin" ]; then
    eval "$("$brew_bin" shellenv)"
    break
  fi
done
unset brew_bin

# PATH (no duplicates)
typeset -U path PATH
path=("$HOME/.local/bin" "$HOME/.opencode/bin" $path)
export PATH

# oh-my-zsh
export ZSH="$HOME/.oh-my-zsh"
ZSH_THEME="orng"   # custom theme, installed from config/zsh/orng.zsh-theme
plugins=()
[ -r "$ZSH/oh-my-zsh.sh" ] && source "$ZSH/oh-my-zsh.sh"

# zsh-autosuggestions: loaded from wherever it is installed (oh-my-zsh custom dir,
# brew, or apt), so the install method does not matter. Silently skipped if missing.
for _zas in \
  "${ZSH_CUSTOM:-$ZSH/custom}/plugins/zsh-autosuggestions/zsh-autosuggestions.zsh" \
  "${HOMEBREW_PREFIX:-/nonexistent}/share/zsh-autosuggestions/zsh-autosuggestions.zsh" \
  /usr/share/zsh-autosuggestions/zsh-autosuggestions.zsh; do
  if [ -r "$_zas" ]; then
    source "$_zas"
    break
  fi
done
unset _zas

# Local overrides (set PROJ_DIR here when the projects folder is not ~/Projetos)
[ -f "$HOME/.zshrc.local" ] && source "$HOME/.zshrc.local"

# proj <name>: cd into <projects dir>/<name>; plain `proj` goes to the projects dir.
# The projects dir is $PROJ_DIR (machine-specific, set in ~/.zshrc.local), default ~/Projetos.
proj() {
  local base="${PROJ_DIR:-$HOME/Projetos}"
  if [ -z "$1" ]; then
    cd "$base"
  else
    cd "$base/$1"
  fi
}
_proj() {
  local base="${PROJ_DIR:-$HOME/Projetos}"
  _files -W "$base" -/
}
(( $+functions[compdef] )) && compdef _proj proj
