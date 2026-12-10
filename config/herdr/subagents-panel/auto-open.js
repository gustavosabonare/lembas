#!/usr/bin/env node
'use strict';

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

function createdWorkspace() {
  let event = {};
  try { event = JSON.parse(process.env.HERDR_PLUGIN_EVENT_JSON || '{}') || {}; } catch {}
  return (event.data && event.data.workspace) || null;
}

function targetOf(args) {
  if (args.tabId) return { tabId: args.tabId, paneId: args.paneId || null };
  const ws = createdWorkspace();
  return { tabId: ws && ws.active_tab_id, paneId: null };
}

async function tabPanes(tabId) {
  return (await herdr.paneList()).filter((p) => p.tab_id === tabId);
}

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

async function main() {
  const target = targetOf(parseArgs(process.argv.slice(2)));
  if (!target.tabId) throw new Error('no workspace in HERDR_PLUGIN_EVENT_JSON and no --tab given');

  const panes = await waitForPanes(target.tabId);
  if (!panes.length) throw new Error('tab ' + target.tabId + ' has no panes after ' + TRIES + ' tries');
  if (hasPanel(panes)) return;
  await openPanel(target.tabId, target.paneId || pickPane(panes));
}

main().catch((e) => { console.error(LOG + e.message); process.exit(1); });
