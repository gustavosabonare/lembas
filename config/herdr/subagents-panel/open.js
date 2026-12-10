'use strict';

const herdr = require('./herdr');
const { rightEdgeSplit, rightSplitPathOf } = require('./model');

const PANEL_LABEL = 'subagents';
const PANEL_SHARE = 0.2;

function hasPanel(panes) {
  return (panes || []).some((p) => p.label === PANEL_LABEL);
}

// Opens the subagents panel as a right-hand split at the right edge of the tab holding paneId. Never focuses it.
async function openPanel(tabId, paneId) {
  const edge = rightEdgeSplit(await herdr.paneLayout(paneId).catch(() => null), PANEL_SHARE) ||
    { paneId, ratio: 1 - PANEL_SHARE };
  const id = await herdr.pluginPaneSplit('panel', edge.paneId, 'right', false, { PANEL_TAB: tabId });
  await herdr.paneRename(id, PANEL_LABEL);
  // herdr opens plugin splits at 50/50: shrink the panel to ~PANEL_SHARE of the tab via the split it created.
  const splitPath = rightSplitPathOf(await herdr.paneLayout(id), id);
  if (splitPath) await herdr.setSplitRatio(id, splitPath, edge.ratio);
  else await herdr.cli(['pane', 'resize', '--pane', id, '--direction', 'right', '--amount', String(edge.ratio - 0.5)]);
  return id;
}

module.exports = { PANEL_LABEL, PANEL_SHARE, hasPanel, openPanel };
