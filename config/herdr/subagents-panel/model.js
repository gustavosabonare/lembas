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

// ---------- rendering: "cards" layout ----------
// One rounded card per subagent: status glyph + agent on the top border, run time · tokens on the
// right, title (up to 2 lines) inside, then the current tool activity while running/blocked.
// Colors follow the opencode "orng" palette on herdr's vesper-based theme ([theme.custom] in
// config/herdr/config.toml): change them together. Every line is painted on THEME.bg (herdr's
// sidebar_bg) so the panel looks the same whatever the terminal background is.

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const THEME = {
  accent: hex('#EC5B2B'), accent2: hex('#EE7948'),
  bg: hex('#141414'), activeRow: hex('#1e1e1e'), selection: hex('#282828'),
  text: hex('#eeeeee'), muted: hex('#808080'), faint: hex('#4a4a4a'),
  red: hex('#e06c75'), yellow: hex('#e5c07b'), green: hex('#98c379'),
};

// Nerd Font glyphs need JetBrainsMono Nerd Font (playbooks/terminal-font.md); 'plain' is Unicode only.
const GLYPHS = {
  nerd: {
    running: '●', blocked: '◆', done: '', failed: '', idle: '○', title: '', ask: '',
    shown: '󰈈', hidden: '󰈉', // eye / eye-off (inactive toggle)
    spin: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
  },
  plain: {
    running: '●', blocked: '◆', done: '✓', failed: '✗', idle: '○', title: '▣', ask: '?', shown: '◉', hidden: '○',
    spin: ['◐', '◓', '◑', '◒'],
  },
};
function glyphSet(name) { return GLYPHS[name] || GLYPHS.nerd; }

const STATUS_COLOR = { running: THEME.accent2, blocked: THEME.yellow, done: THEME.green, failed: THEME.red };
const SPIN_MS = 100; // one spinner step per SPIN_MS

// A line is a list of segments { text, fg, bg, bold }; fg/bg are [r, g, b] or null (text / panel bg).
const seg = (text, fg, bg, bold) => ({ text, fg: fg || null, bg: bg || null, bold: !!bold });
const segsWidth = (segs) => segs.reduce((a, g) => a + width(g.text), 0);

// Status counts of rows; pass `into` to add to an existing count (several parent agents).
function countStatuses(state, rows, into) {
  const counts = into || { running: 0, blocked: 0, done: 0, failed: 0 };
  for (const r of rows) counts[sessionStatus(r.session, state)]++;
  return counts;
}

const isLive = (status) => status === 'running' || status === 'blocked';

// Rows without the inactive (done/failed) subagents. Ancestors of a live subagent stay, so the
// nesting still makes sense.
function activeRows(state, rows) {
  const byId = new Map(rows.map((r) => [r.session.id, r.session]));
  const keep = new Set();
  for (const r of rows) {
    if (!isLive(sessionStatus(r.session, state))) continue;
    for (let s = r.session; s && !keep.has(s.id); s = byId.get(s.parentID)) keep.add(s.id);
  }
  return rows.filter((r) => keep.has(r.session.id));
}

// The inactive toggle button (a pill): "<eye> inactive" while shown, "<eye-off> N hidden" while hidden.
function toggleButton(G, hideInactive, hiddenCount, compact) {
  const T = THEME;
  const icon = hideInactive ? G.hidden : G.shown;
  const label = compact ? '' : hideInactive ? ' ' + hiddenCount + ' hidden' : ' inactive';
  return [seg(' ' + icon, hideInactive ? T.accent2 : T.muted, T.selection), seg(label + ' ', hideInactive ? T.text : T.muted, T.selection)];
}

// Header: "<icon> Subagents   [toggle] <label>", status count chips, a rule. Returns 3 lines plus
// .button = { line, from, to } (0-based columns, end exclusive) for click mapping, or null.
// counts: from countStatuses (summed over all parent agents), or null when nothing is loaded yet:
// no chips and no button then. label: right-aligned text, e.g. "2 agents".
// opts: { hideInactive, hiddenCount }
function renderHeader(counts, label, width_, G, opts) {
  const T = THEME;
  opts = opts || {};
  const lead = [seg(' ' + G.title + ' ', T.accent), seg('Subagents', T.text, null, true)];
  const room = width_ - 1 - segsWidth(lead) - 1; // keep a 1-col gap after the title and at the end
  const total = counts ? counts.running + counts.blocked + counts.done + counts.failed : 0;
  const hasButton = total > 0;
  let title = null, button = null;
  // Widest variant that fits: button + label, button only, compact button, label only.
  const tries = hasButton ? [[false, true], [false, false], [true, false]] : [];
  for (const [compact, withLabel] of tries) {
    const btn = toggleButton(G, opts.hideInactive, opts.hiddenCount || 0, compact);
    const lbl = withLabel && label ? [seg(' '), seg(label, T.muted)] : [];
    const right = btn.concat(lbl);
    if (segsWidth(right) > room) continue;
    const gap = width_ - 1 - segsWidth(lead) - segsWidth(right);
    const from = segsWidth(lead) + gap;
    title = lead.concat([seg(' '.repeat(gap))], right);
    button = { line: 0, from, to: from + segsWidth(btn) };
    break;
  }
  if (!title) {
    const lbl = truncate(label || '', Math.max(0, room));
    title = lead.concat([seg(' '.repeat(Math.max(1, width_ - 1 - segsWidth(lead) - width(lbl)))), seg(lbl, T.muted)]);
  }

  let chips = [];
  if (hasButton) {
    const chip = (st, label) => [seg(G[st] + ' ', STATUS_COLOR[st]), seg(String(counts[st]), T.text, null, true), seg(label ? ' ' + label : '', T.muted)];
    const build = (full) => {
      const items = [];
      if (counts.running) items.push(chip('running', full ? 'running' : ''));
      if (counts.blocked) items.push(chip('blocked', full ? 'needs you' : ''));
      if (counts.done) items.push(chip('done', ''));
      if (counts.failed) items.push(chip('failed', ''));
      const out = [seg(' ')];
      items.forEach((it, i) => { if (i) out.push(seg(full ? '  ' : ' ')); out.push(...it); });
      return out;
    };
    chips = build(true);
    if (segsWidth(chips) > width_ - 1) chips = build(false);
  }
  const rule = [seg(' ' + '─'.repeat(Math.max(0, width_ - 2)), T.faint)];
  const lines = [title, chips, rule];
  lines.button = button;
  return lines;
}

// Body: list of { row, segs } (row = offset + index into rows, so clicks and scrolling map back to
// subagents; row is null on lines that are not a card).
// state: { rootId, sessions: Map, active: Set, blocked: Set, activity: Map }
// selected: row index of the keyboard cursor (light border). shownId: the session the parent agent's
// TUI shows now; its card is drawn as selected (orange border, highlighted background), one per group.
function renderBody(state, rows, width_, now, selected, G, offset, shownId) {
  offset = offset || 0;
  G = G || GLYPHS.nerd;
  const T = THEME;
  const lines = [];
  rows.forEach((row, i) => {
    const idx = offset + i;
    const s = row.session;
    const status = sessionStatus(s, state);
    const live = status === 'running' || status === 'blocked';
    const sel = !!shownId && s.id === shownId;
    const cursor = idx === selected;
    const bg = sel ? T.activeRow : null;
    const border = sel ? T.accent : cursor ? T.text : status === 'blocked' ? T.yellow : T.faint;
    const dimmed = status === 'done' || status === 'failed';
    const indent = Math.min(row.depth * 2, Math.max(0, width_ - 2 - 16));
    const cw = Math.max(8, width_ - 2 - indent); // card outer width
    const inner = cw - 4;                         // text width between "│ " and " │"
    const pad = [seg(' '.repeat(1 + indent))];
    const edge = (t) => seg(t, border, bg);
    const push = (segs) => lines.push({ row: idx, segs: pad.concat(segs) });

    // Top border: "╭─ ● agent ───── 3m12s · 48K ╮" (tokens dropped when it does not fit).
    const time = formatDuration(runTime(s, live, now));
    const tok = compactNumber(totalTokens(s.tokens));
    const glyph = G[status];
    const name = s.agent || '?';
    // fixed parts: "╭─ " + glyph + " " + " ─ " (1-wide fill) + " ╮" = 9 + glyph
    const room = cw - 9 - width(glyph);
    const withTok = room - Math.min(width(name), 6) >= width(time + ' · ' + tok);
    const meta = withTok ? time + ' · ' + tok : time;
    const agent = truncate(name, Math.max(1, room - width(meta)));
    const fill = '─'.repeat(Math.max(1, cw - 8 - width(glyph) - width(agent) - width(meta)));
    push([
      edge('╭─ '), seg(glyph + ' ', STATUS_COLOR[status], bg), seg(agent, sel ? T.accent2 : T.text, bg, true),
      edge(' ' + fill + ' '), seg(time, dimmed ? T.muted : T.text, bg),
      ...(withTok ? [seg(' · ', T.faint, bg), seg(tok, T.muted, bg)] : []), edge(' ╮'),
    ]);

    const body = (segs) => push([edge('│ '), ...segs, seg(' '.repeat(Math.max(0, inner - segsWidth(segs))), null, bg), edge(' │')]);
    let title = wrap(s.title || s.id, inner);
    if (title.length > 2) title = [title[0], truncate(title.slice(1).join(' '), inner)];
    for (const t of title) body([seg(t, dimmed && !sel ? T.muted : T.text, bg, sel)]);

    if (live) {
      const blocked = status === 'blocked';
      const lead = blocked ? G.ask : G.spin[Math.floor(now / SPIN_MS) % G.spin.length];
      const act = blocked ? 'waiting for permission/answer' : (summarizeTool(state.activity.get(s.id)) || 'working…');
      body([seg(lead + ' ', blocked ? T.yellow : T.accent2, bg), seg(truncate(act, inner - width(lead) - 1), blocked ? T.yellow : T.muted, bg)]);
    }
    push([edge('╰' + '─'.repeat(Math.max(0, cw - 2)) + '╯')]);
  });
  return lines;
}

// Status of a parent agent (root session): running, blocked or idle.
function rootStatus(state) {
  const root = state && state.root;
  if (!root) return 'idle';
  if (state.blocked.has(root.id)) return 'blocked';
  return state.active.has(root.id) ? 'running' : 'idle';
}

// One parent agent as an outer card wrapping its subagent cards:
//   ╭─ ○ build ──────────────╮
//   │ <root session title>    │
//   │ ╭─ ● general ── 3m · 4K╮│ ...
//   ╰────────────────────────╯
// Border orange when its pane is the focused one (several agents), yellow when it waits for you.
// Inner lines keep their row index, so clicks and scrolling still map to subagents.
function renderGroupCard(g, width_, now, selected, G, offset) {
  const T = THEME;
  const st = rootStatus(g.data);
  const glyph = G[st];
  const border = g.focused ? T.accent : st === 'blocked' ? T.yellow : T.faint;
  const cw = Math.max(10, width_ - 2); // outer card width (1-col margin on each side, as inner cards)
  const inner = cw - 4;                // text width between "│ " and " │"
  const edge = (t) => seg(t, border);
  const lines = [];
  const wrapLine = (row, segs) => {
    const pad = Math.max(0, cw - 2 - segsWidth(segs));
    lines.push({ row, segs: [seg(' '), edge('│'), ...segs, seg(' '.repeat(pad)), edge('│')] });
  };

  // Top border: "╭─ ○ build ───────╮"
  const agent = truncate(g.agent || 'opencode', Math.max(1, cw - 7 - width(glyph)));
  const fill = '─'.repeat(Math.max(1, cw - 6 - width(glyph) - width(agent)));
  lines.push({ row: null, segs: [seg(' '), edge('╭─ '), seg(glyph + ' ', st === 'idle' ? T.muted : STATUS_COLOR[st]),
    seg(agent, g.focused ? T.accent : T.text, null, true), edge(' ' + fill + '╮')] });
  if (g.title) wrapLine(null, [seg(' '), seg(truncate(g.title, inner), T.muted)]);

  if (g.data && g.rows.length) {
    // renderBody(w) draws cards from column 1 to w-2: give it the space between the outer borders.
    for (const l of renderBody(g.data, g.rows, cw - 2, now, selected, G, offset, g.shownId)) wrapLine(l.row, l.segs);
  } else {
    wrapLine(null, [seg(' '), seg(truncate(g.notice || 'No subagents yet', inner), T.muted)]);
  }
  lines.push({ row: null, segs: [seg(' '), edge('╰' + '─'.repeat(Math.max(0, cw - 2)) + '╯')] });
  return lines;
}

// Body for several parent agents: one outer card each (renderGroupCard), separated by a blank line.
// Row indices run across all groups (see renderBody).
// groups: [{ agent, title, focused, data, rows (visible ones), notice, shownId }]
function renderGroups(groups, width_, now, selected, G) {
  const lines = [];
  let offset = 0;
  groups.forEach((g, i) => {
    if (i) lines.push({ row: null, segs: [] });
    lines.push(...renderGroupCard(g, width_, now, selected, G, offset));
    if (g.data) offset += g.rows.length;
  });
  return lines;
}

// Footer: a rule and one line, either the key help or a flash message (yellow).
function renderFooter(width_, message) {
  const T = THEME;
  const rule = [seg(' ' + '─'.repeat(Math.max(0, width_ - 2)), T.faint)];
  if (message) return [rule, [seg(' '), seg(truncate(message, width_ - 1), T.yellow)]];
  const keys = [['↑↓', 'select'], ['⏎', 'parent'], ['p', 'pane'], ['q', 'close']];
  const build = (sep, labels) => { // labels: which keys keep their label
    const line = [seg(' ')];
    keys.forEach(([key, label], i) => {
      if (i) line.push(seg(sep, T.faint));
      line.push(seg(key, T.accent2));
      if (labels[i]) line.push(seg(' ' + label, T.muted));
    });
    return line;
  };
  // Widest variant that fits: all labels with dots, without dots, without "select", keys only.
  const all = [true, true, true, true], none = [false, false, false, false];
  const variants = [build(' · ', all), build('  ', all), build('  ', [false, true, true, true]), build('  ', none)];
  return [rule, variants.find((l) => segsWidth(l) <= width_) || variants[variants.length - 1]];
}

// Plain notice line ("Loading…", "No OpenCode in this tab"...).
function noticeLine(text, width_) { return [seg(' ' + truncate(text, width_ - 1), THEME.muted)]; }

// Scroll offset that keeps the selected row's lines visible.
function scrollFor(lines, selected, height, prevOffset) {
  if (height <= 0 || selected < 0) return 0;
  let first = -1, last = -1;
  lines.forEach((l, i) => { if (l.row === selected) { if (first < 0) first = i; last = i; } });
  let off = Math.min(prevOffset || 0, Math.max(0, lines.length - height));
  if (first < 0) return off;
  if (first > 0 && lines[first - 1].row == null && last - first + 1 < height) first--; // group header above
  if (first < off) off = first;
  if (last >= off + height) off = Math.min(first, last - height + 1);
  return Math.max(0, off);
}

// Truecolor ANSI for one line, painted on the panel background and padded (or clipped) to width_.
function segsToAnsi(segs, width_) {
  const T = THEME;
  let used = 0, out = '';
  for (const g of segs) {
    let text = g.text;
    if (width_ != null) {
      const room = width_ - used;
      if (room <= 0) break;
      if (width(text) > room) text = chars(text).slice(0, room).join('');
    }
    used += width(text);
    out += '\x1b[' + (g.bold ? 1 : 22) + ';38;2;' + (g.fg || T.text).join(';') + ';48;2;' + (g.bg || T.bg).join(';') + 'm' + text;
  }
  if (width_ != null && used < width_) out += '\x1b[22;48;2;' + T.bg.join(';') + 'm' + ' '.repeat(width_ - used);
  return out + '\x1b[0m';
}
function segsToPlain(segs) { return segs.map((g) => g.text).join(''); }

// ---------- herdr conversation pane layout ----------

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

// The pane on the right edge of a `pane layout` result (tallest, then topmost, when several touch it), and
// the split ratio that gives a pane split off its right side about `share` of the whole tab width.
// herdr cannot split the tab root, so this is as far right as a new pane can go. Returns null without panes.
function rightEdgeSplit(layout, share) {
  const panes = (layout && layout.panes) || [];
  if (!panes.length) return null;
  const right = (p) => p.rect.x + p.rect.width;
  const edge = Math.max(...panes.map(right));
  const pane = panes.filter((p) => right(p) === edge)
    .sort((a, b) => b.rect.height - a.rect.height || a.rect.y - b.rect.y)[0];
  const total = (layout.area && layout.area.width) || edge;
  const ratio = 1 - (share * total) / pane.rect.width;
  return { paneId: pane.pane_id, ratio: Math.min(0.85, Math.max(0.3, ratio)) };
}

// Socket path of an OpenCode TUI's navigation server: a parent's herdr pane id, or the conversation
// pane's OPENCODE_NAV_ID.
function navSocketPath(paneId, runtimeDir) {
  return (runtimeDir || '/tmp') + '/opencode-nav-' + String(paneId).replace(/[^A-Za-z0-9_-]/g, '_') + '.sock';
}

module.exports = {
  compactNumber, formatDuration, totalTokens, sessionStatus, runTime, summarizeTool, latestToolFromMessages,
  flattenTree, activeRows, countStatuses, truncate, wrap, width, renderHeader, renderBody, renderGroups, renderFooter, noticeLine, scrollFor, segsToAnsi, segsToPlain,
  glyphSet, THEME,
  navSocketPath, rightEdgeSplit, splitIdToPath, rightSplitPathOf,
};
