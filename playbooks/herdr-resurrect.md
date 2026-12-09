# herdr-resurrect

## Goal

The herdr plugin [herdr-resurrect](https://github.com/ntindle/herdr-resurrect) is installed and enabled, pinned to the reviewed commit. It snapshots workspaces, tabs, panes, cwd, running programs and agents, and relaunches them after a crash, reboot or `herdr server stop`.

herdr already restores the session shape (workspaces, tabs, panes, cwd) on its own, but panes come back as bare shells. This plugin adds: relaunching the programs that were running (allowlisted), versioned snapshots, and named reusable spaces.

## Preconditions

- herdr is installed (`playbooks/herdr.md`): `herdr --version` (0.7.0 or newer).
- Node.js is on `PATH` (`playbooks/node-nvm.md`): `node --version`. The plugin has no npm dependencies.
- Optional: `fzf` on `PATH`, only for the named-space pickers (`open-space`, `delete-space`).

## Steps

There is no apt/brew/npm/curl method: herdr plugins are installed by herdr itself from GitHub.

Skip the install if `herdr plugin list` already shows `ntindle.herdr-resurrect` at the pinned commit.

1. Install, pinned to the reviewed commit (a plugin runs as your user, unsandboxed, so never install an unreviewed ref):

   ```sh
   herdr plugin install ntindle/herdr-resurrect --ref dab5bed632ccb28b480ae1bd601b4f60a41f66f1 --yes
   ```

2. Leave the defaults. On first run the plugin seeds `settings.json` (`autoRestore: false`) and `allowlist.txt` in its config dir (`herdr plugin config-dir ntindle.herdr-resurrect`). Autosave on session changes is on by default; restore is a manual action.

## Verification

```sh
herdr plugin list                                                   # ntindle.herdr-resurrect enabled @dab5bed...
herdr plugin action invoke ntindle.herdr-resurrect.save
herdr plugin action invoke ntindle.herdr-resurrect.restore-preview  # run after save finishes, not in parallel
herdr plugin log list --plugin ntindle.herdr-resurrect              # both "succeeded", exit_code 0
```

The `save` log says `saved N pane(s)` and the preview lists the planned actions with `[DRY RUN]`.

## Rollback

```sh
herdr plugin uninstall ntindle.herdr-resurrect
```

Snapshots stay in `~/.local/state/herdr/plugins/ntindle.herdr-resurrect/`; delete that directory to remove them too.

## Notes

- **Use after a restart**: start herdr, then run the `Resurrect: restore last snapshot` action. It only fills panes that are idle shells, so running it twice is safe. Preview first with `Resurrect: preview restore (dry run)`.
- **Agent conversations**: the plugin resumes Claude, Codex, Gemini, Copilot and Cursor sessions. It relaunches OpenCode fresh; resuming the OpenCode conversation is the job of herdr's own integration, installed by `playbooks/herdr.md` (`[session] resume_agents_on_restore`, on by default). Do not set it to `false`.
- **Updating**: review the new code first, then reinstall with the new `--ref` and update the commit here.
- **Not tracked in the repo**: `~/.config/herdr/plugins.json` (absolute, machine-specific paths), the plugin's config dir (defaults are seeded) and the snapshots (they hold command lines and paths from this machine).
- Docs: https://github.com/ntindle/herdr-resurrect
