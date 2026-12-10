#!/usr/bin/env node
// Usage:
//   panel.js [--tab <tabId>]                     interactive panel (herdr plugin pane `panel`; tab from $PANEL_TAB)
//   panel.js --snapshot <rootSessionID> [--width N] [--color]   print the tree once (no herdr needed)
//   panel.js --workspace <wsId> [--tab <tabId>] [--width N] [--color]   print the OpenCode panes of a workspace and its worktree-group mates once
'use strict';

const net = require('net');
const M = require('./model');
const oc = require('./opencode');
const { wsOfPane, wsOfTab, groupMates, selectPanes } = require('./scope');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--tab' || a === '--snapshot' || a === '--width' || a === '--workspace') out[a.slice(2)] = argv[++i];
    else if (a === '--color') out.color = true;
  }
  return out;
}


const G = M.glyphSet(process.env.SUBAGENTS_PANEL_ICONS);

async function snapshotMode(rootId, width, color) {
  const data = await oc.snapshot(rootId);
  const rows = M.flattenTree(data.sessions, rootId);
  const now = Date.now();
  const ids = [rootId].concat(rows.map((r) => r.session.id));
  const fetched = await oc.mapLimit(ids, 4, (id) => oc.usage(id));
  const usages = new Map();
  ids.forEach((id, i) => { if (fetched[i]) usages.set(id, fetched[i]); });
  const lines = M.renderHeader(M.countStatuses(data, rows), '', width, G).lines.slice();
  const group = { agent: data.root && data.root.agent, title: data.root && data.root.title, data, rows, notice: 'No subagents' };
  for (const l of M.renderGroups([group], width, now, -1, G, usages)) lines.push(l.segs);
  const fmt = color ? (l) => M.segsToAnsi(l, width) : (l) => M.segsToPlain(l).replace(/\s+$/, '');
  process.stdout.write(lines.map(fmt).join('\n') + '\n');
}

async function workspaceMode(wsId, tabId, width, color) {
  const herdr = require('./herdr');
  const [panes, workspaces] = await Promise.all([herdr.paneList(), herdr.workspaceList()]);
  const ws = workspaces.find((w) => w.workspace_id === wsId);
  const tab = tabId || (ws && ws.active_tab_id);
  if (!tab) throw new Error('workspace ' + wsId + ' not found (and no --tab given)');
  const ok = (p) => p && p.agent === 'opencode' && !String(p.label || '').startsWith('subagent');
  const entries = selectPanes(panes, workspaces, tab, ok);
  const now = Date.now();
  const usages = new Map();
  const blocks = [];
  let counts = null;
  for (const { pane, heading } of entries) {
    const rootId = (pane.agent_session && pane.agent_session.value) || null;
    if (!rootId) {
      blocks.push({ agent: 'opencode', title: '', data: null, rows: [], notice: 'Waiting for an OpenCode session…', heading });
      continue;
    }
    try {
      const data = await oc.snapshot(rootId);
      const rows = M.flattenTree(data.sessions, rootId);
      const ids = [rootId].concat(rows.map((r) => r.session.id));
      const fetched = await oc.mapLimit(ids, 4, (id) => oc.usage(id));
      ids.forEach((id, i) => { if (fetched[i]) usages.set(id, fetched[i]); });
      counts = M.countStatuses(data, rows, counts);
      blocks.push({ agent: data.root && data.root.agent, title: data.root && data.root.title, data, rows, notice: 'No subagents', heading });
    } catch (e) {
      blocks.push({ agent: 'opencode', title: '', data: null, rows: [], notice: 'OpenCode: ' + e.message.split('\n')[0], heading });
    }
  }
  const label = blocks.length > 1 ? blocks.length + ' agents' : '';
  const lines = M.renderHeader(counts, label, width, G).lines.slice();
  for (const l of M.renderGroups(blocks, width, now, -1, G, usages)) lines.push(l.segs);
  const fmt = color ? (l) => M.segsToAnsi(l, width) : (l) => M.segsToPlain(l).replace(/\s+$/, '');
  process.stdout.write(lines.map(fmt).join('\n') + '\n');
}


const HEADER_ROWS = 3;
const SGR_MOUSE = /^\x1b\[<(\d+);(\d+);(\d+)([Mm])/;

function interactive(tabId) {
  const herdr = require('./herdr');
  const out = process.stdout;
  const S = {
    self: process.env.HERDR_PANE_ID || null,
    groups: new Map(),
    mates: new Set(),
    workspaces: [],
    focusedPane: null,
    hideInactive: true,
    viewMode: 'tree',
    expanded: new Set(),
    headerButtons: null,
    selectedId: null,
    showCursor: false,
    scroll: 0,
    follow: true,
    bodyH: 0,
    bodyLines: [],
    bodyFirstRow: HEADER_ROWS,
    notice: '',
    message: '', messageUntil: 0,
    conversation: null,
    convCounter: 0,
    conversationPaneIds: new Set(),
    opening: false,
    usages: new Map(),
  };

  const enter = '\x1b[?1049h\x1b[?25l\x1b[?1000h\x1b[?1006h';
  const leave = '\x1b[?1000l\x1b[?1006l\x1b[?25h\x1b[?1049l';
  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    try { out.write(leave); } catch {}
    try { if (process.stdin.isTTY) process.stdin.setRawMode(false); } catch {}
  };
  out.write(enter);
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.resume();
  process.on('exit', restore);
  for (const sig of ['SIGTERM', 'SIGHUP', 'SIGINT']) process.on(sig, () => { restore(); process.exit(0); });

  const flash = (msg) => { S.message = msg; S.messageUntil = Date.now() + 4000; render(); };

  const usageMap = () => {
    const m = new Map();
    for (const [id, u] of S.usages) if (u && u.data) m.set(id, u.data);
    return m;
  };
  const usageLoading = new Set();

  async function loadUsages(g) {
    if (!g.data) return;
    const ids = [];
    for (const s of g.data.sessions.values()) {
      if (usageLoading.has(s.id)) continue;
      const st = M.sessionStatus(s, g.data);
      const live = st === 'running' || st === 'blocked';
      if (S.usages.has(s.id) && !live) continue;
      ids.push(s.id);
    }
    if (!ids.length) return;
    for (const id of ids) usageLoading.add(id);
    await oc.mapLimit(ids, 4, async (id) => {
      try {
        const prev = S.usages.get(id);
        const data = (await oc.usage(id)) || (prev && prev.data) || null;
        S.usages.set(id, { at: Date.now(), data });
      } finally {
        usageLoading.delete(id);
      }
    });
    render();
  }

  function requestUsages(g, delay = 500) {
    if (!g.data) return;
    clearTimeout(g.usageTimer);
    g.usageTimer = setTimeout(() => { loadUsages(g).catch(() => {}); }, delay);
  }

  function groupRows(g) {
    if (!g.data) return [];
    return S.hideInactive ? M.activeRows(g.data, g.rows) : g.rows;
  }

  function view() {
    const out = [];
    for (const g of S.groups.values()) for (const r of groupRows(g)) out.push(Object.assign({ group: g }, r));
    return out;
  }

  function selectedIndex(rows) {
    rows = rows || view();
    const i = rows.findIndex((r) => r.session.id === S.selectedId);
    return i >= 0 ? i : (rows.length ? 0 : -1);
  }

  function groupNotice(g, visible) {
    if (g.error && !g.data) return g.error;
    if (!g.rootId) return 'Waiting for an OpenCode session…';
    if (!g.data) return 'Loading…';
    if (!visible.length && g.rows.length) return 'No active subagents · h shows ' + g.rows.length + ' inactive';
    return 'No subagents yet';
  }

  function render() {
    if (restored) return;
    const W = Math.max(10, out.columns || 40);
    const H = Math.max(4, out.rows || 20);
    const now = Date.now();
    const groups = [...S.groups.values()];
    const loaded = groups.filter((g) => g.data);
    let counts = null, total = 0, shown = 0;
    const blocks = groups.map((g) => {
      const visible = groupRows(g);
      if (g.data) { counts = M.countStatuses(g.data, g.rows, counts); total += g.rows.length; shown += visible.length; }
      const root = g.data && g.data.root;
      return {
        agent: root && root.agent, title: root ? root.title : '', focused: groups.length > 1 && g.paneId === S.focusedPane,
        data: g.data, rows: visible, notice: groupNotice(g, visible), shownId: g.shownId, heading: g.heading,
      };
    });
    const label = groups.length > 1 ? groups.length + ' agents' : '';
    const header = M.renderHeader(loaded.length ? counts : null, label, W, G,
      { hideInactive: S.hideInactive, hiddenCount: total - shown, viewMode: S.viewMode });
    const frame = header.lines.slice();
    S.headerButtons = header.buttons;
    const footer = M.renderFooter(W, now < S.messageUntil ? S.message : '');
    S.bodyFirstRow = frame.length + 1;
    const bodyH = Math.max(0, H - frame.length - footer.length);
    S.bodyH = bodyH;
    if (groups.length) {
      const rows = view();
      const sel = selectedIndex(rows);
      if (sel >= 0) S.selectedId = rows[sel].session.id;
      S.bodyLines = M.renderGroups(blocks, W, now, S.showCursor ? sel : -1, G, usageMap(), S.viewMode, S.expanded);
      if (S.follow) S.scroll = M.scrollFor(S.bodyLines, sel, bodyH, S.scroll);
      S.scroll = M.scrollBy(S.bodyLines.length, bodyH, S.scroll, 0);
      for (const l of S.bodyLines.slice(S.scroll, S.scroll + bodyH)) frame.push(l.segs);
    } else {
      S.bodyLines = [];
      frame.push(M.noticeLine(S.notice || 'Loading…', W));
    }
    while (frame.length < H - footer.length) frame.push([]);
    frame.push(...footer);
    out.write('\x1b[H' + frame.slice(0, H).map((l) => M.segsToAnsi(l, W)).join('\r\n'));
  }

  function spinning() {
    for (const g of S.groups.values()) {
      if (g.data && g.rows.some((r) => g.data.active.has(r.session.id) && !g.data.blocked.has(r.session.id))) return true;
    }
    return false;
  }

  function requestSnapshot(g, delay = 300) {
    if (!g.rootId) return;
    clearTimeout(g.timer);
    g.timer = setTimeout(() => runSnapshot(g), delay);
  }
  function snapshotStillWanted(g, requestedRootId) {
    return requestedRootId === g.rootId && S.groups.get(g.paneId) === g;
  }
  async function runSnapshot(g) {
    if (g.running) { g.again = true; return; }
    g.running = true;
    const rootId = g.rootId;
    try {
      const data = await oc.snapshot(rootId);
      if (snapshotStillWanted(g, rootId)) {
        g.data = data;
        g.rows = M.flattenTree(data.sessions, rootId);
        g.error = '';
      }
    } catch (e) {
      if (snapshotStillWanted(g, rootId)) { g.error = 'OpenCode: ' + e.message.split('\n')[0]; flash(g.error); }
    }
    g.running = false;
    if (g.again) { g.again = false; requestSnapshot(g, 0); }
    render();
    loadUsages(g).catch(() => {});
  }
  const snapshotAll = (delay) => { for (const g of S.groups.values()) requestSnapshot(g, delay); };

  function groupOf(sid) {
    for (const g of S.groups.values()) if (g.data && g.data.sessions.has(sid)) return g;
    return null;
  }

  function onOpencodeEvent(evt) {
    const d = evt && evt.data;
    if (!d) return;
    const type = evt.type;
    const at = evt.created || Date.now();
    if (type === 'session.created') {
      const info = d.info || d.session || d;
      const g = info.parentID && groupOf(info.parentID);
      if (g && !g.data.sessions.has(info.id)) {
        g.data.sessions.set(info.id, Object.assign({ tokens: {}, time: { created: at } }, info));
        g.rows = M.flattenTree(g.data.sessions, g.rootId);
        render();
        requestSnapshot(g);
      }
      return;
    }
    const sid = d.sessionID || d.id;
    const g = groupOf(sid);
    if (!g) return;
    const D = g.data;
    const s = D.sessions.get(sid);
    s.time = s.time || {};
    const execution = type.startsWith('session.execution.');
    switch (type) {
      case 'session.usage.updated': s.tokens = d.tokens || s.tokens; requestUsages(g); break;
      case 'session.model.selected':
        if (d.model && typeof d.model === 'object' && typeof d.model.id === 'string') {
          s.model = d.model;
          if (sid === D.rootId && D.root) D.root.model = d.model;
        }
        break;
      case 'session.renamed': if (d.title) s.title = d.title; requestSnapshot(g); break;
      case 'session.deleted': requestSnapshot(g); break;
      case 'session.execution.started':
        D.active.add(sid); s.time.busy = at; delete s.time.idle; delete s.outcome; D.activity.delete(sid); break;
      case 'session.execution.succeeded': case 'session.execution.failed': case 'session.execution.interrupted':
        D.active.delete(sid); D.blocked.delete(sid); s.time.idle = at; s.outcome = type.split('.').pop(); break;
      case 'session.tool.input.started': D.activity.set(sid, { id: d.id, name: d.name, input: null }); break;
      case 'session.tool.called': {
        const a = D.activity.get(sid);
        D.activity.set(sid, { id: d.id, name: (a && a.id === d.id && a.name) || d.name || (a && a.name) || 'tool', input: d.input });
        break;
      }
      case 'permission.asked': case 'form.created': D.blocked.add(sid); break;
      case 'permission.replied': case 'form.replied': case 'form.cancelled': requestSnapshot(g); break;
    }
    if (execution) {
      S.usages.delete(sid);
      requestUsages(g);
      requestSnapshot(g);
    }
    render();
  }

  function startStream() {
    oc.eventStream(onOpencodeEvent, () => setTimeout(() => { startStream(); snapshotAll(0); }, 1000));
  }

  const baseOk = (p) => p && p.agent === 'opencode' && p.pane_id !== S.self &&
    !S.conversationPaneIds.has(p.pane_id) && !String(p.label || '').startsWith('subagent');
  const isCandidate = (p) => baseOk(p) && (p.tab_id === tabId || S.mates.has(wsOfPane(p)));
  const inUnlistedWorkspace = (p) => baseOk(p) && !S.workspaces.some((w) => w.workspace_id === wsOfPane(p));

  function createConversation(paneId, sessionId, navId, parent) {
    return { paneId, sessionId, navId, parent };
  }

  function createGroup(paneId) {
    return {
      paneId,
      rootId: null,
      data: null,
      rows: [],
      error: '',
      timer: null,
      usageTimer: null,
      running: false,
      again: false,
      shownId: null,
      heading: null,
      workspaceId: null,
    };
  }

  function upsertGroup(p, into) {
    into = into || S.groups;
    let g = S.groups.get(p.pane_id);
    if (!g) g = createGroup(p.pane_id);
    into.set(p.pane_id, g);
    const root = (p.agent_session && p.agent_session.value) || null;
    if (root !== g.rootId) {
      g.rootId = root; g.data = null; g.rows = []; g.error = '';
      clearTimeout(g.timer);
      clearTimeout(g.usageTimer);
      requestSnapshot(g, 0);
    }
    return g;
  }

  function removeGroup(id) {
    const g = S.groups.get(id);
    if (!g) return;
    clearTimeout(g.timer);
    clearTimeout(g.usageTimer);
    S.groups.delete(id);
  }

  function setNotice() { S.notice = S.groups.size ? '' : 'No OpenCode in this tab'; }

  async function refreshPanes() {
    let panes;
    try {
      [panes] = await Promise.all([herdr.paneList(), herdr.workspaceList().then((w) => { S.workspaces = w; return w; }, () => S.workspaces)]);
    } catch (e) { flash(e.message); return; }
    const workspaces = S.workspaces;
    const alive = new Set(panes.map((p) => p.pane_id));
    if (S.conversation && !alive.has(S.conversation.paneId)) S.conversation = null;
    for (const id of S.conversationPaneIds) if (!alive.has(id)) S.conversationPaneIds.delete(id);
    S.mates = new Set(groupMates(workspaces, wsOfTab(tabId)).map((w) => w.workspace_id));
    const entries = selectPanes(panes, workspaces, tabId, baseOk);
    const groups = new Map();
    for (const e of entries) {
      const g = upsertGroup(e.pane, groups);
      g.heading = e.heading;
      g.workspaceId = wsOfPane(e.pane);
    }
    for (const [id, g] of S.groups) if (!groups.has(id)) { clearTimeout(g.timer); clearTimeout(g.usageTimer); }
    S.groups = groups;
    const focused = entries.map((e) => e.pane).find((p) => p.focused);
    if (focused) S.focusedPane = focused.pane_id;
    setNotice();
    render();
  }

  function forgetPane(id) {
    S.conversationPaneIds.delete(id);
    if (S.conversation && S.conversation.paneId === id) S.conversation = null;
  }

  let refreshTimer = null;
  const refreshSoon = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(refreshPanes, 200); };

  async function onHerdrEvent(msg) {
    const d = msg.data || {};
    // Subscriptions use dotted names; events arrive as "pane_focused" etc.
    switch (String(msg.event).replace(/_/g, '.')) {
      case 'pane.focused': {
        const id = d.pane_id;
        if (!id || id === S.self || S.conversationPaneIds.has(id)) return;
        if (S.groups.has(id)) { S.focusedPane = id; render(); return; }
        try {
          const p = await herdr.paneGet(id);
          if (isCandidate(p)) { S.focusedPane = id; refreshSoon(); }
        } catch {}
        return;
      }
      case 'pane.updated': {
        const p = d.pane;
        if (!p) { refreshSoon(); return; }
        if (isCandidate(p)) {
          if (!S.groups.has(p.pane_id)) { refreshSoon(); return; }
          upsertGroup(p);
          if (p.focused) S.focusedPane = p.pane_id;
          render();
        } else if (S.groups.has(p.pane_id)) {
          refreshSoon();
        } else if (inUnlistedWorkspace(p)) {
          refreshSoon();
        }
        return;
      }
      case 'pane.closed': {
        const id = d.pane_id || (d.pane && d.pane.pane_id);
        forgetPane(id);
        if (S.groups.has(id)) { removeGroup(id); setNotice(); render(); }
        return;
      }
      case 'tab.focused': refreshSoon(); return;
    }
  }

  const selected = () => view()[selectedIndex()];

  function move(delta, keyboard = true) {
    const rows = view();
    if (!rows.length) return;
    S.showCursor = keyboard;
    S.follow = true;
    const i = Math.min(rows.length - 1, Math.max(0, selectedIndex() + delta));
    S.selectedId = rows[i].session.id;
    render();
  }

  function scrollView(delta) {
    S.follow = false;
    S.scroll = M.scrollBy(S.bodyLines.length, S.bodyH, S.scroll, delta);
    render();
  }

  function step(delta, page) {
    if (view().length) move(page ? delta * 10 : delta);
    else scrollView(page ? delta * 10 : delta);
  }

  const inOtherWorkspace = (g) => !!g.workspaceId && g.workspaceId !== wsOfTab(tabId);

  async function focusParent(g) {
    try {
      if (inOtherWorkspace(g)) await herdr.workspaceFocus(g.workspaceId).catch(() => {});
      await herdr.agentFocus(g.paneId);
    } catch (e) {
      flash('focus failed: ' + e.message.split('\n')[0]);
    }
  }

  function toggleInactive() {
    S.hideInactive = !S.hideInactive;
    S.scroll = 0;
    S.follow = true;
    flash(S.hideInactive ? 'Inactive subagents hidden (h to show)' : 'Showing all subagents');
  }

  function toggleViewMode() {
    S.viewMode = S.viewMode === 'tree' ? 'cards' : 'tree';
    S.follow = true;
    flash(S.viewMode === 'tree' ? 'Tree view (t for cards)' : 'Card view (t for tree)');
  }

  function setExpanded(id, open) {
    if (!id) return;
    if (open) S.expanded.add(id);
    else S.expanded.delete(id);
    render();
  }

  function toggleExpanded(id) {
    setExpanded(id, !S.expanded.has(id));
  }

  function navRequest(socketPath, request) {
    return new Promise((resolve) => {
      const sock = net.connect(socketPath);
      let buf = '';
      const done = (reply) => { clearTimeout(timer); sock.destroy(); resolve(reply); };
      const timer = setTimeout(() => done(null), 1500);
      sock.on('connect', () => sock.write(JSON.stringify(request) + '\n'));
      sock.on('data', (d) => {
        buf += d.toString();
        const i = buf.indexOf('\n');
        if (i < 0) return;
        try { done(JSON.parse(buf.slice(0, i))); } catch { done(null); }
      });
      sock.on('error', () => done(null));
      sock.on('close', () => done(null));
    });
  }
  const navigate = async (socketPath, sessionId) => {
    const r = await navRequest(socketPath, { sessionID: sessionId });
    return !!(r && r.ok === true);
  };

  async function openConversation(row) {
    const session = row.session;
    const parent = row.group.paneId;
    if (S.opening) return;
    S.opening = true;
    try {
      if (S.conversation && S.conversation.parent !== parent) {
        await herdr.paneClose(S.conversation.paneId).catch(() => {});
        forgetPane(S.conversation.paneId);
      }
      if (inOtherWorkspace(row.group)) await herdr.workspaceFocus(row.group.workspaceId).catch(() => {});
      const c = S.conversation;
      if (c && c.sessionId === session.id) {
        try { await herdr.pluginPaneFocus(c.paneId); return; } catch { forgetPane(c.paneId); }
      }
      if (S.conversation) {
        if (await navigate(M.navSocketPath(c.navId, process.env.XDG_RUNTIME_DIR), session.id)) {
          c.sessionId = session.id;
          await herdr.paneRename(c.paneId, 'subagent:' + session.id).catch(() => {});
          await herdr.pluginPaneFocus(c.paneId).catch(() => {});
          flash('Showing ' + (session.title || session.id));
          return;
        }
        await herdr.paneClose(c.paneId).catch(() => {});
        forgetPane(c.paneId);
      }
      const navId = 'conv-' + process.pid + '-' + (++S.convCounter);
      const env = { OC_SESSION: session.id, OPENCODE_NAV_ID: navId };
      if (session.location && session.location.directory) env.OC_DIR = session.location.directory;
      const paneId = await herdr.pluginPaneSplit('conversation', parent, 'down', { focus: true, env });
      S.conversationPaneIds.add(paneId);
      S.conversation = createConversation(paneId, session.id, navId, parent);
      await herdr.paneRename(paneId, 'subagent:' + session.id).catch(() => {});
      flash('Opened ' + (session.title || session.id));
    } catch (e) {
      flash('open failed: ' + e.message.split('\n')[0]);
    } finally {
      S.opening = false;
    }
  }

  let toggling = false;
  async function toggleInParent(row) {
    if (toggling) return;
    toggling = true;
    try {
      const session = row.session;
      const path = M.navSocketPath(row.group.paneId, process.env.XDG_RUNTIME_DIR);
      const cur = await navRequest(path, { current: true });
      if (!cur) { flash('parent TUI not reachable'); return; }
      const back = cur.ok === true && cur.sessionID === session.id && row.group.rootId;
      const target = back ? row.group.rootId : session.id;
      const r = await navRequest(path, { sessionID: target });
      if (!r) flash('parent TUI not reachable');
      else if (r.ok !== true) flash('parent: ' + (r.error || 'navigation failed'));
      else {
        row.group.shownId = target;
        flash(back ? 'Back to parent' : 'Shown in parent');
        if (inOtherWorkspace(row.group)) await focusParent(row.group);
      }
    } finally {
      toggling = false;
    }
  }

  let polling = false;
  async function pollShown() {
    if (polling || toggling) return;
    polling = true;
    try {
      const groups = [...S.groups.values()];
      const replies = await Promise.all(groups.map((g) =>
        navRequest(M.navSocketPath(g.paneId, process.env.XDG_RUNTIME_DIR), { current: true })));
      let changed = false;
      groups.forEach((g, i) => {
        const r = replies[i];
        const id = (r && r.ok === true && r.sessionID) || null;
        if (id !== g.shownId) { g.shownId = id; changed = true; }
      });
      if (changed && !toggling) render();
    } finally {
      polling = false;
    }
  }

  async function quit() {
    if (S.conversation) await herdr.paneClose(S.conversation.paneId).catch(() => {});
    restore();
    if (S.self) await herdr.paneClose(S.self).catch(() => {});
    process.exit(0);
  }

  function onClick(x, y) {
    const btns = S.headerButtons;
    const hitButton = (r) => r && y === r.line + 1 && x - 1 >= r.from && x - 1 < r.to;
    if (btns) {
      if (hitButton(btns.view)) { toggleViewMode(); return; }
      if (hitButton(btns.inactive)) { toggleInactive(); return; }
    }
    if (y - S.bodyFirstRow >= S.bodyH) return;
    S.follow = false;
    const line = M.lineHit(S.bodyLines, S.scroll, S.bodyFirstRow, y);
    if (!line) return;
    const rows = view();
    if (M.belongsToRow(line)) {
      if (!rows[line.row]) return;
      if (S.viewMode === 'tree' && line.marker && x - 1 >= line.marker.from && x - 1 < line.marker.to) {
        toggleExpanded(rows[line.row].session.id);
        return;
      }
      S.selectedId = rows[line.row].session.id;
      S.showCursor = false;
      render();
      toggleInParent(rows[line.row]);
    } else if (line.card != null) {
      const g = [...S.groups.values()][line.card];
      if (!g) return;
      if (S.viewMode === 'tree' && line.marker && x - 1 >= line.marker.from && x - 1 < line.marker.to && g.data) {
        toggleExpanded(g.data.rootId);
        return;
      }
      focusParent(g);
    }
  }

  process.stdin.on('data', (buf) => {
    let s = buf.toString();
    while (s.length) {
      let m;
      if ((m = SGR_MOUSE.exec(s))) {
        const b = +m[1];
        if (m[4] === 'M') {
          if (b === 64) scrollView(-3);
          else if (b === 65) scrollView(3);
          else if (b === 0) onClick(+m[2], +m[3]);
        }
        s = s.slice(m[0].length);
        continue;
      }
      if ((m = /^\x1b(\[|O)([AB])/.exec(s))) { step(m[2] === 'A' ? -1 : 1, false); s = s.slice(m[0].length); continue; }
      if ((m = /^\x1b(\[|O)([CD])/.exec(s))) {
        if (S.viewMode === 'tree') { const r = selected(); if (r) setExpanded(r.session.id, m[2] === 'C'); }
        s = s.slice(m[0].length);
        continue;
      }
      if ((m = /^\x1b\[([56])~/.exec(s))) { step(m[1] === '5' ? -1 : 1, true); s = s.slice(m[0].length); continue; }
      if ((m = /^\x1b\[[0-9;]*[A-Za-z~]/.exec(s))) { s = s.slice(m[0].length); continue; }
      const ch = s[0];
      s = s.slice(1);
      if (ch === 'k') step(-1, false);
      else if (ch === 'j') step(1, false);
      else if (ch === ' ') { if (S.viewMode === 'tree') { const r = selected(); if (r) toggleExpanded(r.session.id); } }
      else if (ch === 't') toggleViewMode();
      else if (ch === '\r' || ch === '\n') { const r = selected(); if (r) toggleInParent(r); }
      else if (ch === 'p') { const r = selected(); if (r) openConversation(r); }
      else if (ch === 'h') toggleInactive();
      else if (ch === 'q' || ch === '\x03') { quit(); return; }
    }
  });
  out.on('resize', render);

  render();
  herdr.subscribe(['pane.focused', 'pane.updated', 'pane.closed', 'tab.focused'], (m) => { onHerdrEvent(m).catch(() => {}); }, refreshPanes);
  startStream();
  let lastTick = 0;
  setInterval(() => {
    const now = Date.now();
    if (spinning() || now - lastTick >= 1000) { lastTick = now; render(); }
  }, 100);
  setInterval(pollShown, 1000);
  setInterval(refreshPanes, 10000);
  setInterval(() => snapshotAll(0), 30000);
}


const args = parseArgs(process.argv.slice(2));
const tab = args.tab || process.env.PANEL_TAB || process.env.HERDR_TAB_ID;
const fail = (e) => { console.error(e.message); process.exit(1); };
if (args.workspace) {
  workspaceMode(args.workspace, args.tab, Math.max(24, parseInt(args.width, 10) || 40), args.color).catch(fail);
} else if (args.snapshot) {
  snapshotMode(args.snapshot, Math.max(24, parseInt(args.width, 10) || 40), args.color).catch(fail);
} else if (tab) {
  interactive(tab);
} else {
  console.error('usage: panel.js [--tab <tabId>] | --snapshot <rootSessionID> [--width N] [--color] | --workspace <wsId> [--tab <tabId>] [--width N] [--color]   (tab also from $PANEL_TAB)');
  process.exit(2);
}
