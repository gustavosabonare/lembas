#!/usr/bin/env bash
# Minimal, deterministic base for a new machine: git, curl, opencode, then ./install.sh.
# Everything else (zsh, oh-my-zsh, herdr, ...) is done by an agent following playbooks/.
#
# Install order everywhere: apt/brew -> npm -> curl.
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib/common.sh"

OS="$(detect_os)"
SUDO=""
[ "$(id -u)" -eq 0 ] || SUDO="sudo"

case "$OS" in
  linux)
    have apt-get || die "only Debian/Ubuntu (apt) is supported on Linux"
    ;;
  macos)
    have brew || die "Homebrew is required on macOS: https://brew.sh"
    ;;
  *) die "unsupported OS: $(uname -s)" ;;
esac

# 1. git + curl
for pkg in git curl; do
  have "$pkg" && continue
  log "installing $pkg"
  if [ "$OS" = linux ]; then
    $SUDO apt-get update -qq
    $SUDO apt-get install -y "$pkg"
  else
    brew install "$pkg"
  fi
done

# 2. opencode: brew -> npm -> curl
if have opencode; then
  log "opencode already installed ($(opencode --version 2>&1 | head -1))"
else
  if have brew; then
    log "installing opencode with brew"
    brew install opencode
  elif have npm; then
    log "installing opencode with npm (@opencode/cli)"
    npm install -g @opencode/cli
  else
    log "installing opencode with the official installer"
    curl -fsSL https://opencode.ai/install | bash
  fi
  have opencode || warn "opencode is not on PATH yet; it will be after ./install.sh and a new shell"
fi

# 3. copy the files listed in `manifest`
"$LEMBAS_ROOT/install.sh" "$@"

cat <<'EOF'

Base is ready. Next, open this repo with an agent and ask it to run the playbooks:
  playbooks/zsh-oh-my-zsh.md
  playbooks/herdr.md
  playbooks/opencode.md   (verification and version check)
Then do the logins listed in README.md.
EOF
