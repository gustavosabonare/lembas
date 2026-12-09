# orng: oh-my-zsh theme matching the opencode "orng" palette (orange #EC5B2B).
# Same layout as robbyrussell: status arrow, directory, git branch.

# Arrow: orange on success, red on failure.
PROMPT='%(?:%{$FG[202]%}➜ :%{$fg_bold[red]%}➜ )'
PROMPT+=' %{$FG[208]%}%c%{$reset_color%} $(git_prompt_info)'

ZSH_THEME_GIT_PROMPT_PREFIX="%{$FG[202]%}git:(%{$FG[208]%}"
ZSH_THEME_GIT_PROMPT_SUFFIX="%{$reset_color%} "
ZSH_THEME_GIT_PROMPT_DIRTY="%{$FG[202]%}) %{$fg[yellow]%}✗"
ZSH_THEME_GIT_PROMPT_CLEAN="%{$FG[202]%})"
