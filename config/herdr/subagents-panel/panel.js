#!/usr/bin/env node
// Subagents panel for herdr: lists the subagent sessions of the focused OpenCode pane of a tab.
// Usage:
//   panel.js [--tab <tabId>]                     interactive panel (herdr plugin pane `panel`; tab from $PANEL_TAB)
//   panel.js --snapshot <rootSessionID> [--width N] [--color]   print the tree once (no herdr needed)
'use strict';

const net = require('net');
const M = require('./model');
const oc = require('./opencode');

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--tab' || a === '--snapshot' || a === '--width') out[a.slice(2)] = argv[++i];
    else if (a === '--color') out.color = true;
  }
  return out;
}

// ---------- snapshot mode ----------

// Glyph set: Nerd Font by default; SUBAGENTS_PANEL_ICONS=plain for plain Unicode.
const G = M.glyphSet(process.env.SUBAGENTS_PANEL_ICONS);

async function snapshotMode(rootId, width, color) {
  const data = await oc.snapshot(rootId);
  const rows = M.flattenTree(data.sessions, rootId);
  const now = Date.now();
  const lines = M.renderHeader(data, rows, '-', width, G);
  if (!rows.length) lines.push(M.noticeLine('No subagents', width));
  for (const l of M.renderBody(data, rows, width, now, -1, G)) lines.push(l.segs);
  const fmt = color ? (l) => M.segsToAnsi(l, width) : (l) => M.segsToPlain(l).replace(/\s+$/, '');
  process.stdout.write(lines.map(fmt).join('\n') + '\n');
}

// ---------- interactive mode ----------

function interactive(tabId) {
  const herdr = require('./herdr');
  const out = process.stdout;
  const S = {
    self: process.env.HERDR_PANE_ID || null,
    parentPane: null,          // OpenCode pane whose tree is shown
    rootId: null,
    data: null,                // last snapshot (see opencode.snapshot), mutated by live events
    rows: [],                  // all subagent rows (flattenTree)
    hideInactive: false,       // toggle (h / header button): hide done and failed subagents
    button: null,              // header toggle button position, from model.renderHeader
    selectedId: null,
    scroll: 0,
    lines: [],                 // last rendered body lines (for click mapping)
    bodyTop: 3,                // first screen row of the body (1-based)
    notice: '',                // "No OpenCode in this tab", errors while loading...
    message: '', messageUntil: 0,
    convs: new Map(),          // parent pane id -> [{paneId, sessionId}] in open order
    ownPanes: new Set(),       // conversation panes we opened (ignored for focus tracking)
    opening: false,
  };

  // ----- terminal -----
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

  // ----- render -----
  // Rows on screen: all of them, or only the live ones (and their ancestors) when hiding inactive.
  function view() {
    return S.hideInactive && S.data ? M.activeRows(S.data, S.rows) : S.rows;
  }

  function selectedIndex() {
    const rows = view();
    const i = rows.findIndex((r) => r.session.id === S.selectedId);
    return i >= 0 ? i : (rows.length ? 0 : -1);
  }

  function render() {
    if (restored) return;
    const W = Math.max(10, out.columns || 40);
    const H = Math.max(4, out.rows || 20);
    const now = Date.now();
    const rows = view();
    const frame = M.renderHeader(S.data, S.rows, S.parentPane || 'opencode', W, G,
      { hideInactive: S.hideInactive, hiddenCount: S.rows.length - rows.length });
    S.button = frame.button;
    const footer = M.renderFooter(W, now < S.messageUntil ? S.message : '');
    S.bodyTop = frame.length + 1;
    const bodyH = Math.max(0, H - frame.length - footer.length);
    if (S.data && rows.length) {
      const sel = selectedIndex();
      if (sel >= 0) S.selectedId = rows[sel].session.id;
      S.lines = M.renderBody(S.data, rows, W, now, sel, G);
      S.scroll = M.scrollFor(S.lines, sel, bodyH, S.scroll);
      for (const l of S.lines.slice(S.scroll, S.scroll + bodyH)) frame.push(l.segs);
    } else {
      S.lines = [];
      const text = S.notice || (!S.data ? 'Loading…' : S.rows.length ? 'No active subagents · h shows ' + S.rows.length + ' inactive' : 'No subagents yet');
      frame.push(M.noticeLine(text, W));
    }
    while (frame.length < H - footer.length) frame.push([]);
    frame.push(...footer);
    out.write('\x1b[H' + frame.slice(0, H).map((l) => M.segsToAnsi(l, W)).join('\r\n'));
  }

  // Re-render often while a subagent runs (spinner), else once a second (live run times).
  function spinning() {
    return !!S.data && S.rows.some((r) => S.data.active.has(r.session.id) && !S.data.blocked.has(r.session.id));
  }

  // ----- OpenCode data -----
  let snapTimer = null, snapRunning = false, snapAgain = false;
  function requestSnapshot(delay = 300) {
    if (!S.rootId) return;
    clearTimeout(snapTimer);
    snapTimer = setTimeout(runSnapshot, delay);
  }
  async function runSnapshot() {
    if (snapRunning) { snapAgain = true; return; }
    snapRunning = true;
    const rootId = S.rootId;
    try {
      const data = await oc.snapshot(rootId);
      if (rootId === S.rootId) { // ignore results for a root we already left
        S.data = data;
        S.rows = M.flattenTree(data.sessions, rootId);
        S.notice = '';
      }
    } catch (e) {
      if (rootId === S.rootId) flash('OpenCode: ' + e.message.split('\n')[0]);
    }
    snapRunning = false;
    if (snapAgain) { snapAgain = false; requestSnapshot(0); }
    render();
  }

  function onOpencodeEvent(evt) {
    const d = evt && evt.data;
    if (!d || !S.data) return;
    const type = evt.type;
    const D = S.data;
    const at = evt.created || Date.now();
    if (type === 'session.created') {
      const info = d.info || d.session || d;
      if (info.parentID && D.sessions.has(info.parentID) && !D.sessions.has(info.id)) {
        D.sessions.set(info.id, Object.assign({ tokens: {}, time: { created: at } }, info));
        S.rows = M.flattenTree(D.sessions, S.rootId);
        render();
        requestSnapshot();
      }
      return;
    }
    const sid = d.sessionID || d.id;
    const s = D.sessions.get(sid);
    if (!s) return;
    s.time = s.time || {};
    switch (type) {
      case 'session.usage.updated': s.tokens = d.tokens || s.tokens; break;
      case 'session.renamed': if (d.title) s.title = d.title; requestSnapshot(); break;
      case 'session.deleted': requestSnapshot(); break;
      case 'session.execution.started':
        D.active.add(sid); s.time.busy = at; delete s.time.idle; delete s.outcome; D.activity.delete(sid);
        requestSnapshot(); break;
      case 'session.execution.succeeded': case 'session.execution.failed': case 'session.execution.interrupted':
        D.active.delete(sid); D.blocked.delete(sid); s.time.idle = at; s.outcome = type.split('.').pop();
        requestSnapshot(); break;
      case 'session.tool.input.started': D.activity.set(sid, { id: d.id, name: d.name, input: null }); break;
      case 'session.tool.called': {
        const a = D.activity.get(sid);
        D.activity.set(sid, { id: d.id, name: (a && a.id === d.id && a.name) || d.name || (a && a.name) || 'tool', input: d.input });
        break;
      }
      case 'permission.asked': case 'form.created': D.blocked.add(sid); break;
      case 'permission.replied': case 'form.replied': case 'form.cancelled': requestSnapshot(); break;
    }
    render();
  }

  // The SSE stream is volatile: restart it and re-snapshot whenever it ends.
  function startStream() {
    oc.eventStream(onOpencodeEvent, () => setTimeout(() => { startStream(); requestSnapshot(0); }, 1000));
  }

  // ----- herdr: which OpenCode pane to follow -----
  const isCandidate = (p) => p && p.tab_id === tabId && p.agent === 'opencode' && p.pane_id !== S.self &&
    !S.ownPanes.has(p.pane_id) && !String(p.label || '').startsWith('subagent');

  function setParent(p) {
    S.parentPane = p.pane_id;
    const root = p.agent_session && p.agent_session.value;
    if (!root) { S.notice = 'Waiting for an OpenCode session…'; S.rootId = null; S.data = null; S.rows = []; render(); return; }
    if (root !== S.rootId) {
      S.rootId = root; S.data = null; S.rows = []; S.selectedId = null; S.scroll = 0; S.notice = '';
      requestSnapshot(0);
    }
    render();
  }

  function noParent() {
    S.parentPane = null; S.rootId = null; S.data = null; S.rows = [];
    S.notice = 'No OpenCode in this tab';
    render();
  }

  // Re-read the pane list: forget closed conversation panes and (re)pick the followed pane.
  async function refreshPanes() {
    let panes;
    try { panes = await herdr.paneList(); } catch (e) { flash(e.message); return; }
    const alive = new Set(panes.map((p) => p.pane_id));
    for (const [parent, list] of S.convs) {
      const kept = list.filter((c) => alive.has(c.paneId));
      if (kept.length) S.convs.set(parent, kept); else S.convs.delete(parent);
    }
    for (const id of S.ownPanes) if (!alive.has(id)) S.ownPanes.delete(id);
    const current = panes.find((p) => p.pane_id === S.parentPane);
    if (current && isCandidate(current)) return setParent(current);
    const cands = panes.filter(isCandidate);
    const pick = cands.find((p) => p.focused) || cands[0];
    if (pick) setParent(pick); else noParent();
  }

  function forgetPane(id) {
    S.ownPanes.delete(id);
    for (const [parent, list] of S.convs) {
      const kept = list.filter((c) => c.paneId !== id);
      if (kept.length) S.convs.set(parent, kept); else S.convs.delete(parent);
    }
  }

  async function onHerdrEvent(msg) {
    const d = msg.data || {};
    switch (msg.event) {
      case 'pane.focused': {
        const id = d.pane_id;
        if (!id || id === S.self || id === S.parentPane || S.ownPanes.has(id)) return;
        try { const p = await herdr.paneGet(id); if (isCandidate(p)) setParent(p); } catch {}
        return;
      }
      case 'pane.updated': {
        const p = d.pane;
        if (!p) return;
        if (p.pane_id === S.parentPane) {
          if (isCandidate(p)) setParent(p); else refreshPanes(); // OpenCode left that pane
        } else if (p.focused && isCandidate(p)) {
          setParent(p);
        }
        return;
      }
      case 'pane.closed': {
        const id = d.pane_id || (d.pane && d.pane.pane_id);
        forgetPane(id);
        if (id === S.parentPane) refreshPanes();
        return;
      }
      case 'tab.focused': refreshPanes(); return;
    }
  }

  // ----- actions -----
  const selected = () => view()[selectedIndex()];

  function move(delta) {
    const rows = view();
    if (!rows.length) return;
    const i = Math.min(rows.length - 1, Math.max(0, selectedIndex() + delta));
    S.selectedId = rows[i].session.id;
    render();
  }

  function toggleInactive() {
    S.hideInactive = !S.hideInactive;
    S.scroll = 0;
    flash(S.hideInactive ? 'Inactive subagents hidden (h to show)' : 'Showing all subagents');
  }

  // Open the session's conversation in a new pane between the parent pane and the panel (spiral layout).
  async function openConversation(session) {
    if (!S.parentPane || S.opening) return;
    for (const list of S.convs.values()) {
      const hit = list.find((c) => c.sessionId === session.id);
      if (hit) {
        try { await herdr.pluginPaneFocus(hit.paneId); return; } catch { forgetPane(hit.paneId); } // gone: open a new one
      }
    }
    S.opening = true;
    const parent = S.parentPane;
    try {
      let list = S.convs.get(parent) || [];
      for (const old of M.evictions(list)) {
        await herdr.paneClose(old.paneId).catch(() => {});
        forgetPane(old.paneId);
      }
      list = S.convs.get(parent) || [];
      const { target, direction } = M.nextSplit(parent, list);
      // The `conversation` entrypoint (conversation.sh) runs `opencode --session $OC_SESSION` in $OC_DIR
      // with HERDR_PANE_ID/HERDR_ENV removed, so herdr's OpenCode integration stays inactive there.
      const env = { OC_SESSION: session.id };
      if (session.location && session.location.directory) env.OC_DIR = session.location.directory;
      const paneId = await herdr.pluginPaneSplit('conversation', target, direction, true, env);
      S.ownPanes.add(paneId);
      S.convs.set(parent, list.concat({ paneId, sessionId: session.id }));
      await herdr.paneRename(paneId, 'subagent:' + session.id).catch(() => {});
      flash('Opened ' + (session.title || session.id));
    } catch (e) {
      flash('open failed: ' + e.message.split('\n')[0]);
    } finally {
      S.opening = false;
    }
  }

  // Ask the parent OpenCode TUI (via its nav socket) to show the session.
  function showInParent(session) {
    if (!S.parentPane) return;
    const path = M.navSocketPath(S.parentPane, process.env.XDG_RUNTIME_DIR);
    const sock = net.connect(path);
    const timer = setTimeout(() => { sock.destroy(); flash('parent did not answer'); }, 1500);
    sock.on('connect', () => {
      sock.end(JSON.stringify({ sessionID: session.id }) + '\n');
      clearTimeout(timer);
      flash('Shown in parent');
    });
    sock.on('error', () => { clearTimeout(timer); flash('parent TUI not reachable'); });
  }

  async function quit() {
    const all = [...S.convs.values()].flat();
    await Promise.allSettled(all.map((c) => herdr.paneClose(c.paneId)));
    restore();
    // Close our own pane too; if herdr kills us first that is fine.
    if (S.self) await herdr.paneClose(S.self).catch(() => {});
    process.exit(0);
  }

  // ----- input -----
  // x, y: 1-based screen column and row of the click.
  function onClick(x, y) {
    const b = S.button;
    if (b && y === b.line + 1 && x - 1 >= b.from && x - 1 < b.to) { toggleInactive(); return; }
    const idx = S.scroll + (y - S.bodyTop);
    const line = S.lines[idx];
    const rows = view();
    if (!line || idx < S.scroll || !rows[line.row]) return;
    S.selectedId = rows[line.row].session.id;
    render();
    openConversation(rows[line.row].session);
  }

  process.stdin.on('data', (buf) => {
    let s = buf.toString();
    while (s.length) {
      let m;
      if ((m = /^\x1b\[<(\d+);(\d+);(\d+)([Mm])/.exec(s))) { // SGR mouse
        const b = +m[1];
        if (m[4] === 'M') {
          if (b === 64) move(-1);
          else if (b === 65) move(1);
          else if (b === 0) onClick(+m[2], +m[3]);
        }
        s = s.slice(m[0].length);
        continue;
      }
      if ((m = /^\x1b(\[|O)([AB])/.exec(s))) { move(m[2] === 'A' ? -1 : 1); s = s.slice(m[0].length); continue; }
      if ((m = /^\x1b\[([56])~/.exec(s))) { move(m[1] === '5' ? -10 : 10); s = s.slice(m[0].length); continue; }
      if ((m = /^\x1b\[[0-9;]*[A-Za-z~]/.exec(s))) { s = s.slice(m[0].length); continue; } // other escapes
      const ch = s[0];
      s = s.slice(1);
      if (ch === 'k') move(-1);
      else if (ch === 'j') move(1);
      else if (ch === '\r' || ch === '\n') { const r = selected(); if (r) openConversation(r.session); }
      else if (ch === 'p') { const r = selected(); if (r) showInParent(r.session); }
      else if (ch === 'h') toggleInactive();
      else if (ch === 'q' || ch === '\x03') { quit(); return; }
    }
  });
  out.on('resize', render);

  // ----- start -----
  render();
  herdr.subscribe(['pane.focused', 'pane.updated', 'pane.closed', 'tab.focused'], (m) => { onHerdrEvent(m).catch(() => {}); }, refreshPanes);
  startStream();
  let lastTick = 0;
  setInterval(() => {                   // spinner + live run times
    const now = Date.now();
    if (spinning() || now - lastTick >= 1000) { lastTick = now; render(); }
  }, 100);
  setInterval(refreshPanes, 10000);     // reconcile panes we may have missed
  setInterval(() => requestSnapshot(0), 30000); // safety net for missed OpenCode events
}

// ---------- main ----------

const args = parseArgs(process.argv.slice(2));
const tab = args.tab || process.env.PANEL_TAB || process.env.HERDR_TAB_ID;
if (args.snapshot) {
  snapshotMode(args.snapshot, Math.max(24, parseInt(args.width, 10) || 40), args.color).catch((e) => { console.error(e.message); process.exit(1); });
} else if (tab) {
  interactive(tab);
} else {
  console.error('usage: panel.js [--tab <tabId>] | --snapshot <rootSessionID> [--width N] [--color]   (tab also from $PANEL_TAB)');
  process.exit(2);
}
