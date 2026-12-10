'use strict';

// Pure helpers: which panes belong to a tab and which belong to its worktree group.
// Workspaces are in the same group iff both have a worktree with an equal repo_key.

const wsOfTab = (tabId) => String(tabId).split(':')[0];
const wsOfPane = (p) => p.workspace_id || wsOfTab(p.tab_id || '');

function groupMates(workspaces, ownWsId) {
  const own = (workspaces || []).find((w) => w.workspace_id === ownWsId);
  const key = own && own.worktree && own.worktree.repo_key;
  if (!key) return [];
  return workspaces.filter((w) => w.workspace_id !== ownWsId && w.worktree && w.worktree.repo_key === key);
}

function selectPanes(panes, workspaces, tabId, ok) {
  const out = [];
  for (const p of panes) if (p.tab_id === tabId && ok(p)) out.push({ pane: p, heading: null });
  for (const mate of groupMates(workspaces, wsOfTab(tabId))) {
    let first = true;
    for (const p of panes) {
      if (wsOfPane(p) !== mate.workspace_id || !ok(p)) continue;
      out.push({ pane: p, heading: first ? (mate.label || mate.workspace_id) : null });
      first = false;
    }
  }
  return out;
}

module.exports = { wsOfPane, wsOfTab, groupMates, selectPanes };
