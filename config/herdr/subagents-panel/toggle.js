#!/usr/bin/env node
// Plugin action `toggle`: open the subagents panel to the right of the focused pane, or close it
// (and the conversation panes it opened) when the tab already has one.
'use strict';

const herdr = require('./herdr');
const { rightSplitPathOf } = require('./model');

const PANEL_LABEL = 'subagents';
const CONVERSATION_PREFIX = 'subagent:';
const PANEL_RATIO = 0.8; // the panel gets 1 - 0.8 = 20% of the split pane's width

function context() {
  let ctx = {};
  try { ctx = JSON.parse(process.env.HERDR_PLUGIN_CONTEXT_JSON || '{}') || {}; } catch {}
  return {
    tabId: ctx.tab_id || process.env.HERDR_TAB_ID || process.env.HERDR_ACTIVE_TAB_ID,
    paneId: ctx.focused_pane_id || process.env.HERDR_PANE_ID || process.env.HERDR_ACTIVE_PANE_ID,
  };
}

async function main() {
  const { tabId, paneId } = context();
  if (!tabId || !paneId) throw new Error('no focused tab/pane in the plugin context');

  const panes = (await herdr.paneList()).filter((p) => p.tab_id === tabId);
  const panel = panes.find((p) => p.label === PANEL_LABEL);
  if (panel) {
    const doomed = panes.filter((p) => p.pane_id === panel.pane_id || String(p.label || '').startsWith(CONVERSATION_PREFIX));
    await Promise.allSettled(doomed.map((p) => herdr.paneClose(p.pane_id)));
    return;
  }

  const id = await herdr.pluginPaneSplit('panel', paneId, 'right', false, { PANEL_TAB: tabId });
  await herdr.paneRename(id, PANEL_LABEL);
  // herdr opens plugin splits at 50/50: shrink the panel to ~20% via the split it created.
  const splitPath = rightSplitPathOf(await herdr.paneLayout(id), id);
  if (splitPath) await herdr.setSplitRatio(id, splitPath, PANEL_RATIO);
  else await herdr.cli(['pane', 'resize', '--pane', id, '--direction', 'right', '--amount', String(PANEL_RATIO - 0.5)]);
}

main().catch((e) => { console.error('subagents-panel toggle: ' + e.message); process.exit(1); });
