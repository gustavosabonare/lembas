#!/usr/bin/env node
'use strict';

const herdr = require('./herdr');
const { PANEL_LABEL, openPanel } = require('./open');

const CONVERSATION_PREFIX = 'subagent:';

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

  await openPanel(tabId, paneId);
}

main().catch((e) => { console.error('subagents-panel toggle: ' + e.message); process.exit(1); });
