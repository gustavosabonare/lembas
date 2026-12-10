#!/usr/bin/env node
'use strict';

// Event hook (workspace.created): opens the subagents panel in the new workspace's active tab, unless it is already there.
// Testing override: node auto-open.js --tab <tabId> --pane <paneId>

const fs = require('fs');
const os = require('os');
const path = require('path');
const herdr = require('./herdr');
const { hasPanel, openPanel } = require('./open');

const CONVERSATION_PREFIX = 'subagent:';
const TRIES = 10;
const RETRY_MS = 300;
const LOG = 'subagents-panel auto-open: ';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--tab') out.tabId = argv[++i];
    else if (argv[i] === '--pane') out.paneId = argv[++i];
  }
  return out;
}

function eventPayload() {
  try { return JSON.parse(process.env.HERDR_PLUGIN_EVENT_JSON || '{}') || {}; } catch { return {}; }
}

// The workspace object may sit at different depths depending on how the event was emitted.
function workspaceOf(obj) {
  const candidates = [
    obj.workspace,
    obj.data && obj.data.workspace,
    obj.event && obj.event.workspace,
    obj.event && obj.event.data && obj.event.data.workspace,
  ];
  return candidates.find((w) => w && typeof w === 'object') || null;
}

function targetOf(args) {
  if (args.tabId) return { tabId: args.tabId, paneId: args.paneId || null };
  const ws = workspaceOf(eventPayload());
  // The new workspace's active tab, not whatever tab is focused.
  // HERDR_TAB_ID is only trusted when the payload has no workspace at all: it may belong to another workspace.
  const tabId = ws ? ws.active_tab_id : process.env.HERDR_TAB_ID;
  return { tabId, paneId: args.paneId || null };
}

async function tabPanes(tabId) {
  return (await herdr.paneList()).filter((p) => p.tab_id === tabId);
}

// Panes may not be listed yet right after workspace creation: retry a bounded number of times.
async function waitForPanes(tabId) {
  for (let i = 0; i < TRIES; i++) {
    const panes = await tabPanes(tabId).catch(() => []);
    if (panes.length) return panes;
    if (i < TRIES - 1) await sleep(RETRY_MS);
  }
  return [];
}

function pickPane(panes) {
  const pane = panes.find((p) => !String(p.label || '').startsWith(CONVERSATION_PREFIX));
  if (!pane) throw new Error('no pane to split in the tab');
  return pane.pane_id;
}

// Serializes concurrent runs for one tab: the pane is only labelled after the split, so check-then-open alone can race.
function lockTab(tabId) {
  const dir = path.join(process.env.HERDR_PLUGIN_STATE_DIR || os.tmpdir(), 'auto-open-' + tabId.replace(/[^\w.-]/g, '_') + '.lock');
  for (let i = 0; i < 2; i++) {
    try { fs.mkdirSync(dir); return dir; } catch (e) {
      if (e.code !== 'EEXIST') return null;
      try { if (Date.now() - fs.statSync(dir).mtimeMs > 30000) fs.rmdirSync(dir); else return false; } catch { return false; }
    }
  }
  return false;
}

async function main() {
  const target = targetOf(parseArgs(process.argv.slice(2)));
  if (!target.tabId) throw new Error('no tab id in the event or environment');

  const panes = await waitForPanes(target.tabId);
  if (!panes.length) throw new Error('tab ' + target.tabId + ' has no panes after ' + TRIES + ' tries');
  const lock = lockTab(target.tabId);
  if (lock === false) return; // another run is opening it
  try {
    // Idempotent: an existing panel is left alone (never closed). Re-read under the lock.
    if (hasPanel(await tabPanes(target.tabId))) return;
    await openPanel(target.tabId, target.paneId || pickPane(panes));
  } finally {
    if (lock) try { fs.rmdirSync(lock); } catch {}
  }
}

main().catch((e) => { console.error(LOG + e.message); process.exit(1); });
