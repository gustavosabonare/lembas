// Pure data/model/render helpers for the subagents panel. No IO here, so it is easy to test.
'use strict';

// ---------- formatting ----------

// 1234 -> "1.2K", 12345 -> "12K", 1500000 -> "1.5M"
function compactNumber(n) {
  n = Math.max(0, Math.round(n || 0));
  if (n < 1000) return String(n);
  const units = [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  for (const [size, unit] of units) {
    if (n >= size) {
      const v = n / size;
      const s = v < 10 ? (Math.round(v * 10) / 10).toString() : String(Math.round(v));
      return s + unit;
    }
  }
  return String(n);
}

// Milliseconds -> "42s", "3m05s", "1h02m".
function formatDuration(ms) {
  if (typeof ms !== 'number' || !(ms >= 0)) return '-';
  const s = Math.floor(ms / 1000);
  if (s < 60) return s + 's';
  const m = Math.floor(s / 60);
  if (m < 60) return m + 'm' + String(s % 60).padStart(2, '0') + 's';
  const h = Math.floor(m / 60);
  return h + 'h' + String(m % 60).padStart(2, '0') + 'm';
}

function totalTokens(t) {
  if (!t) return 0;
  return (t.input || 0) + (t.output || 0) + (t.reasoning || 0);
}

// ---------- session status ----------

// status: 'blocked' | 'running' | 'done' | 'failed'
function sessionStatus(session, state) {
  if (state.blocked.has(session.id)) return 'blocked';
  if (state.active.has(session.id)) return 'running';
  if (session.outcome === 'failed' || session.outcome === 'interrupted') return 'failed';
  return 'done';
}

// Run time of the latest execution. While running: now - busy; finished: idle - busy.
function runTime(session, running, now) {
  const t = session.time || {};
  if (!t.busy) return null;
  if (running) return now - t.busy;
  if (t.idle && t.idle >= t.busy) return t.idle - t.busy;
  return null;
}

// Short "tool: input" summary of the latest tool call, e.g. "bash: npm test".
function summarizeTool(activity) {
  if (!activity || !activity.name) return '';
  const input = activity.input;
  let detail = '';
  if (input && typeof input === 'object') {
    const keys = ['command', 'description', 'filePath', 'file_path', 'path', 'pattern', 'url', 'query', 'prompt'];
    for (const k of keys) {
      if (typeof input[k] === 'string' && input[k].trim()) { detail = input[k]; break; }
    }
    if (!detail) {
      const first = Object.values(input).find((v) => typeof v === 'string' && v.trim());
      if (first) detail = first;
    }
  } else if (typeof input === 'string') {
    detail = input;
  }
  detail = detail.replace(/\s+/g, ' ').trim();
  return detail ? activity.name + ': ' + detail : activity.name;
}

// Latest tool call in a "desc" ordered message page from /api/session/<id>/message.
function latestToolFromMessages(messages) {
  for (const m of messages || []) {
    if (m.type !== 'assistant' || !Array.isArray(m.content)) continue;
    for (let i = m.content.length - 1; i >= 0; i--) {
      const c = m.content[i];
      if (c && c.type === 'tool' && c.name) return { name: c.name, input: c.state && c.state.input };
    }
  }
  return null;
}

// ---------- tree ----------

// Depth-first list of all descendants of rootId, children in creation order.
// Returns [{ session, depth, isLast: bool[] (per ancestor level incl. self), hasChildren }]
function flattenTree(sessions, rootId) {
  const byParent = new Map();
  for (const s of sessions.values()) {
    if (!s.parentID || s.id === rootId) continue;
    if (!byParent.has(s.parentID)) byParent.set(s.parentID, []);
    byParent.get(s.parentID).push(s);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => ((a.time && a.time.created) || 0) - ((b.time && b.time.created) || 0) || (a.id < b.id ? -1 : 1));
  }
  const out = [];
  const seen = new Set([rootId]);
  const walk = (parentId, lastFlags) => {
    const kids = byParent.get(parentId) || [];
    kids.forEach((s, i) => {
      if (seen.has(s.id)) return; // guard against cycles
      seen.add(s.id);
      const flags = lastFlags.concat(i === kids.length - 1);
      out.push({ session: s, depth: flags.length - 1, isLast: flags, hasChildren: (byParent.get(s.id) || []).length > 0 });
      walk(s.id, flags);
    });
  };
  walk(rootId, []);
  return out;
}

// Tree prefixes for a row: first line ("│ ├ ") and continuation lines ("│ │ ").
function treePrefixes(row) {
  let base = '';
  for (let i = 0; i < row.isLast.length - 1; i++) base += row.isLast[i] ? '  ' : '│ ';
  const self = row.isLast[row.isLast.length - 1];
  return {
    first: base + (self ? '└ ' : '├ '),
    cont: base + (self ? '  ' : '│ ') + (row.hasChildren ? '│ ' : '  '),
  };
}

// ---------- text width helpers (code points; good enough for a narrow panel) ----------

function chars(s) { return Array.from(s || ''); }
function width(s) { return chars(s).length; }

function truncate(s, w) {
  const c = chars(s);
  if (w <= 0) return '';
  if (c.length <= w) return s;
  return c.slice(0, Math.max(0, w - 1)).join('') + '…';
}

// Word-wrap to width w; long words are hard-split.
function wrap(s, w) {
  if (w <= 0) return [];
  const words = String(s || '').replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let cur = '';
  for (let word of words) {
    while (width(word) > w) {
      if (cur) { lines.push(cur); cur = ''; }
      const c = chars(word);
      lines.push(c.slice(0, w).join(''));
      word = c.slice(w).join('');
    }
    if (!word) continue;
    if (!cur) cur = word;
    else if (width(cur) + 1 + width(word) <= w) cur += ' ' + word;
    else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

// ---------- rendering ----------

const ICONS = {
  running: { icon: '◐', style: 'yellow' },
  blocked: { icon: '!', style: 'redBold' },
  done: { icon: '✓', style: 'dim' },
  failed: { icon: '✗', style: 'red' },
};

// Build the body as a list of lines. Each line is a list of segments [{text, style}]
// plus the index of the row (subagent) it belongs to, so clicks map back to rows.
// state: { rootId, sessions: Map, active: Set, blocked: Set, activity: Map }
function renderBody(state, rows, width_, now, selected) {
  const lines = [];
  rows.forEach((row, idx) => {
    const s = row.session;
    const status = sessionStatus(s, state);
    const { icon, style } = ICONS[status];
    const pre = treePrefixes(row);
    const sel = idx === selected;
    const rt = formatDuration(runTime(s, status === 'running' || status === 'blocked', now));
    const meta = [s.agent || '?', rt, compactNumber(totalTokens(s.tokens))].join(' · ');
    const avail = width_ - width(pre.first) - 2;
    lines.push({ row: idx, segs: [
      { text: pre.first, style: 'dim' },
      { text: icon, style },
      { text: ' ' },
      { text: truncate(meta, avail), style: sel ? 'selected' : (status === 'done' ? 'dim' : null) },
    ] });
    const titleWidth = Math.max(1, width_ - width(pre.cont));
    for (const t of wrap(s.title || s.id, titleWidth)) {
      lines.push({ row: idx, segs: [{ text: pre.cont, style: 'dim' }, { text: t, style: sel ? 'selectedTitle' : (status === 'done' ? 'dim' : null) }] });
    }
    if (status === 'running' || status === 'blocked') {
      const act = status === 'blocked' ? 'waiting for permission/answer' : summarizeTool(state.activity.get(s.id));
      if (act) lines.push({ row: idx, segs: [{ text: pre.cont, style: 'dim' }, { text: truncate(act, titleWidth), style: status === 'blocked' ? 'red' : 'dim' }] });
    }
  });
  return lines;
}

// Scroll offset that keeps the selected row's lines visible.
function scrollFor(lines, selected, height, prevOffset) {
  if (height <= 0 || selected < 0) return 0;
  let first = -1, last = -1;
  lines.forEach((l, i) => { if (l.row === selected) { if (first < 0) first = i; last = i; } });
  let off = Math.min(prevOffset || 0, Math.max(0, lines.length - height));
  if (first < 0) return off;
  if (first < off) off = first;
  if (last >= off + height) off = Math.min(first, last - height + 1);
  return Math.max(0, off);
}

const STYLES = {
  dim: '\x1b[2m', yellow: '\x1b[33m', red: '\x1b[31m', redBold: '\x1b[1;31m',
  bold: '\x1b[1m', selected: '\x1b[7m', selectedTitle: '\x1b[1m', header: '\x1b[1;36m',
};

function segsToAnsi(segs) {
  return segs.map((g) => (g.style && STYLES[g.style] ? STYLES[g.style] + g.text + '\x1b[0m' : g.text)).join('');
}
function segsToPlain(segs) { return segs.map((g) => g.text).join(''); }

function headerText(paneId, rootSession) {
  const title = rootSession ? (rootSession.title || rootSession.id) : '…';
  return 'opencode · ' + paneId + ' · ' + title;
}

// ---------- herdr conversation pane layout ----------

const MAX_CONVERSATIONS = 4;

// Spiral layout for conversation panes of one parent pane.
// opened: [{paneId, sessionId}] in open order (oldest first) after any eviction.
// 1st splits the parent to the right; each next splits the last one: down, right, down, ...
function nextSplit(parentPaneId, opened) {
  if (!opened.length) return { target: parentPaneId, direction: 'right' };
  return { target: opened[opened.length - 1].paneId, direction: opened.length % 2 === 1 ? 'down' : 'right' };
}

// Which entries to close before opening a new one (keeps at most MAX_CONVERSATIONS).
function evictions(opened, max = MAX_CONVERSATIONS) {
  return opened.length >= max ? opened.slice(0, opened.length - max + 1) : [];
}

// herdr split ids look like "split_<n>_root" or "split_<n>_0110" (0 = first child, 1 = second).
function splitIdToPath(id) {
  const m = /^split_\d+_(root|[01]+)$/.exec(String(id));
  if (!m) return null;
  return m[1] === 'root' ? [] : Array.from(m[1]).map((c) => c === '1');
}

// In a `pane layout` result, find the left/right split whose second child is exactly `paneId`
// (the split created when the pane was opened to the right of another one). Returns its path or null.
function rightSplitPathOf(layout, paneId) {
  if (!layout) return null;
  const pane = (layout.panes || []).find((p) => p.pane_id === paneId);
  if (!pane) return null;
  const r = pane.rect;
  const cands = (layout.splits || []).filter((s) => s.direction === 'right' && s.rect &&
    s.rect.y === r.y && s.rect.height === r.height &&
    s.rect.x + s.rect.width === r.x + r.width && s.rect.x < r.x);
  cands.sort((a, b) => a.rect.width - b.rect.width); // innermost first
  return cands.length ? splitIdToPath(cands[0].id) : null;
}

// Socket path of the parent TUI's navigation server.
function navSocketPath(paneId, runtimeDir) {
  return (runtimeDir || '/tmp') + '/opencode-nav-' + String(paneId).replace(/[^A-Za-z0-9_-]/g, '_') + '.sock';
}

module.exports = {
  compactNumber, formatDuration, totalTokens, sessionStatus, runTime, summarizeTool, latestToolFromMessages,
  flattenTree, treePrefixes, truncate, wrap, width, renderBody, scrollFor, segsToAnsi, segsToPlain, headerText,
  nextSplit, evictions, MAX_CONVERSATIONS, navSocketPath, splitIdToPath, rightSplitPathOf,
};
