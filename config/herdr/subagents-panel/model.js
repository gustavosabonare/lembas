'use strict';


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


function sessionStatus(session, state) {
  if (state.blocked.has(session.id)) return 'blocked';
  if (state.active.has(session.id)) return 'running';
  if (session.outcome === 'failed' || session.outcome === 'interrupted') return 'failed';
  return 'done';
}

function runTime(session, running, now) {
  const t = session.time || {};
  if (!t.busy) return null;
  if (running) return now - t.busy;
  if (t.idle && t.idle >= t.busy) return t.idle - t.busy;
  return null;
}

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
      if (seen.has(s.id)) return;
      seen.add(s.id);
      const flags = lastFlags.concat(i === kids.length - 1);
      out.push({ session: s, depth: flags.length - 1, isLast: flags, hasChildren: (byParent.get(s.id) || []).length > 0 });
      walk(s.id, flags);
    });
  };
  walk(rootId, []);
  return out;
}


function chars(s) { return Array.from(s || ''); }
function width(s) { return chars(s).length; }

function truncate(s, w) {
  const c = chars(s);
  if (w <= 0) return '';
  if (c.length <= w) return s;
  return c.slice(0, Math.max(0, w - 1)).join('') + '…';
}

function shortModel(model) {
  if (!model || typeof model.id !== 'string' || !model.id.trim()) return null;
  const id = model.id.trim();
  const parts = id.split('-').filter(Boolean);
  const label = (parts.length > 2 ? parts.slice(0, 2) : parts).join('-') || id;
  const provider = typeof model.providerID === 'string' ? model.providerID.trim() : '';
  const identified = parts.length === 1 && provider && provider.toLowerCase() !== 'opencode' ? provider + '/' + label : label;
  const variant = typeof model.variant === 'string' && model.variant.trim() && model.variant.trim() !== 'default'
    ? model.variant.trim() : '';
  return { label: identified, variant };
}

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


const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const THEME = {
  accent: hex('#EC5B2B'), accent2: hex('#EE7948'),
  bg: hex('#141414'), activeRow: hex('#1e1e1e'), selection: hex('#282828'),
  text: hex('#eeeeee'), muted: hex('#808080'), faint: hex('#4a4a4a'),
  red: hex('#e06c75'), yellow: hex('#e5c07b'), green: hex('#98c379'),
  defs: hex('#8b5cf6'), skills: hex('#ee7948'), mcp: hex('#2dd4bf'),
  context: hex('#61afef'), unattributed: hex('#808080'), free: hex('#3a3a3a'), overflow: hex('#e06c75'),
};

const GLYPHS = {
  nerd: {
    running: '●', blocked: '◆', done: '', failed: '', idle: '○', title: '', ask: '',
    shown: '󰈈', hidden: '󰈉',
    spin: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
  },
  plain: {
    running: '●', blocked: '◆', done: '✓', failed: '✗', idle: '○', title: '▣', ask: '?', shown: '◉', hidden: '○',
    spin: ['◐', '◓', '◑', '◒'],
  },
};
function glyphSet(name) { return GLYPHS[name] || GLYPHS.nerd; }

const STATUS_COLOR = { running: THEME.accent2, blocked: THEME.yellow, done: THEME.green, failed: THEME.red };
const SPIN_MS = 100;

const seg = (text, fg, bg, bold) => ({ text, fg: fg || null, bg: bg || null, bold: !!bold });

function modelChip(model, room, T, bg) {
  const short = shortModel(model);
  if (!short) return null;
  const baseWidth = width(short.label) + 2;
  const withVariant = !!short.variant && room >= baseWidth + width(':' + short.variant) + 1;
  if (room < baseWidth + 1) return null;
  const variant = withVariant ? ':' + short.variant : '';
  const segs = [
    seg(' '), seg('[', T.faint, T.selection), seg(short.label, T.muted, T.selection),
    ...(variant ? [seg(variant, T.faint, T.selection)] : []), seg(']', T.faint, T.selection),
  ];
  return { segs, width: segsWidth(segs), label: short.label, variant: variant.slice(1) };
}

const cardLine = (rowIndex, segs) => ({ row: rowIndex, segs });
const chromeLine = (segs) => ({ row: null, segs });
const belongsToRow = (line) => line.row != null;
const segsWidth = (segs) => segs.reduce((a, g) => a + width(g.text), 0);
const TOP_LEFT_CAP = '╭─ ';
const CARD_TOP_RIGHT_CAP = ' ╮';
const GROUP_TOP_RIGHT_CAP = '╮';
const GLYPH_GAP = ' ';
const FILL_GAP = ' ';
const CARD_TOP_FIXED = width(TOP_LEFT_CAP) + width(GLYPH_GAP) + 2 * width(FILL_GAP) + width(CARD_TOP_RIGHT_CAP);
const GROUP_TOP_FIXED = width(TOP_LEFT_CAP) + width(GLYPH_GAP) + width(FILL_GAP) + width(GROUP_TOP_RIGHT_CAP);
const MIN_FILL = 1;
const CARD_MARGIN = ' ';
const CARD_MARGIN_TOTAL = 2 * width(CARD_MARGIN);
const WALL = '│';
const BODY_LEFT = WALL + ' ';
const BODY_RIGHT = ' ' + WALL;
const BODY_FRAME = width(BODY_LEFT) + width(BODY_RIGHT);
const BOTTOM_LEFT_CAP = '╰';
const BOTTOM_RIGHT_CAP = '╯';
const BOTTOM_FIXED = width(BOTTOM_LEFT_CAP) + width(BOTTOM_RIGHT_CAP);
const MIN_CARD_WIDTH = 8;
const MIN_GROUP_WIDTH = 10;
const MIN_INDENTED_CARD_WIDTH = 16;
const INDENT_STEP = 2;
const GROUP_TEXT_GAP = ' ';
const BAR_CELL = '▬';
const CONTEXT_CAP = 300000;
const MIN_BAR_WITH_TOKENS = 6;
const BAR_KEYS = ['defs', 'skills', 'mcp', 'context', 'unattributed'];

function countStatuses(state, rows, into) {
  const counts = into || { running: 0, blocked: 0, done: 0, failed: 0 };
  for (const r of rows) counts[sessionStatus(r.session, state)]++;
  return counts;
}

const isLive = (status) => status === 'running' || status === 'blocked';

function activeRows(state, rows) {
  const byId = new Map(rows.map((r) => [r.session.id, r.session]));
  const keep = new Set();
  for (const r of rows) {
    if (!isLive(sessionStatus(r.session, state))) continue;
    for (let s = r.session; s && !keep.has(s.id); s = byId.get(s.parentID)) keep.add(s.id);
  }
  return rows.filter((r) => keep.has(r.session.id));
}

function toggleButton(G, hideInactive, hiddenCount, compact) {
  const T = THEME;
  const icon = hideInactive ? G.hidden : G.shown;
  const label = compact ? '' : hideInactive ? ' ' + hiddenCount + ' hidden' : ' inactive';
  return [seg(' ' + icon, hideInactive ? T.accent2 : T.muted, T.selection), seg(label + ' ', hideInactive ? T.text : T.muted, T.selection)];
}

function renderHeader(counts, label, width_, G, opts) {
  const T = THEME;
  opts = opts || {};
  const lead = [seg(' ' + G.title + ' ', T.accent), seg('Subagents', T.text, null, true)];
  const room = width_ - 1 - segsWidth(lead) - 1;
  const total = counts ? counts.running + counts.blocked + counts.done + counts.failed : 0;
  const hasButton = total > 0;
  let title = null, button = null;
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
  return { lines: [title, chips, rule], button };
}

function bucketTokens(usage) {
  const out = {};
  for (const b of (usage && usage.buckets) || []) {
    if (!b || !b.id) continue;
    out[b.id] = (out[b.id] || 0) + (b.tokens || 0);
  }
  return out;
}

function allocateSegmentCells(parts, cells) {
  const out = new Array(parts.length).fill(0);
  const total = parts.reduce((a, p) => a + p.tokens, 0);
  if (!parts.length || cells <= 0 || !(total > 0)) return out;
  const allocateByLargestRemainder = (room, atLeastOne) => {
    const quotas = parts.map((p) => (p.tokens / total) * room);
    const base = quotas.map(Math.floor);
    let left = room - base.reduce((a, v) => a + v, 0);
    const order = quotas.map((q, i) => ({ i, r: q - base[i] })).sort((a, b) => b.r - a.r || a.i - b.i);
    for (let k = 0; left > 0; k++, left--) base[order[k % order.length].i]++;
    return base.map((n, i) => n + atLeastOne[i]);
  };
  const atLeastOne = parts.map((p) => (p.atLeastOne && p.tokens > 0 ? 1 : 0));
  const reserved = atLeastOne.reduce((a, v) => a + v, 0);
  if (reserved > cells) return allocateByLargestRemainder(cells, new Array(parts.length).fill(0));
  return allocateByLargestRemainder(cells - reserved, atLeastOne);
}

function contextBar(usage, width_) {
  const w = Math.floor(width_);
  if (!usage || !(w > 0)) return [];
  const span = w;
  const b = bucketTokens(usage);
  const win = usage.window || {};
  const measured = win.measured || 0;
  const limit = win.limit || 0;
  const cap = limit > 0 ? Math.min(CONTEXT_CAP, limit) : CONTEXT_CAP;
  const used = measured > 0 ? measured : (usage.estimatedTotal || 0);
  const bucketSum = Object.values(b).reduce((a, n) => a + n, 0);
  const scale = used > 0 && bucketSum > used ? used / bucketSum : 1;
  const tokens = {
    defs: ((b.baseline || 0) + (b.cm_catalog || 0) + (b.agents_local || 0) + (b.agents_global || 0)) * scale,
    skills: (b.skills || 0) * scale,
    mcp: (b.mcp || 0) * scale,
    context: ((b.chat || 0) + (b.reasoning || 0) + (b.shell || 0) + (b.files || 0) + (b.codemode || 0) +
      (b.agents || 0) + (b.media || 0) + (b.compaction || 0) + (b.notices || 0)) * scale,
    unattributed: measured > 0 ? Math.max(0, measured - bucketSum) : 0,
  };
  const overflow = Math.max(0, used - cap);
  const overCells = overflow > 0 ? Math.min(span, Math.max(1, Math.round((overflow / cap) * span))) : 0;
  const fillW = span - overCells;
  const parts = BAR_KEYS.filter((k) => tokens[k] > 0).map((k) => ({ key: k, tokens: tokens[k], atLeastOne: true }));
  const free = Math.max(0, cap - Math.min(used, cap));
  if (free > 0 || !parts.length) parts.push({ key: 'free', tokens: free });
  const cells = allocateSegmentCells(parts, fillW);
  const segs = [];
  parts.forEach((p, i) => {
    if (cells[i] > 0) segs.push(seg(BAR_CELL.repeat(cells[i]), THEME[p.key], null, true));
  });
  if (overCells > 0) segs.push(seg(BAR_CELL.repeat(overCells), THEME.overflow, null, true));
  return segs;
}

function contextLine(usage, width_) {
  if (!usage) return [];
  const win = usage.window || {};
  const used = win.measured > 0 ? win.measured : (usage.estimatedTotal || 0);
  const label = compactNumber(used);
  const barW = Math.floor(width_) - 1 - width(label);
  if (used > 0 && barW >= MIN_BAR_WITH_TOKENS) {
    return [...contextBar(usage, barW), seg(' '), seg(label, THEME.muted)];
  }
  return contextBar(usage, width_);
}

function renderBody(state, rows, width_, now, selected, G, offset, shownId, usages) {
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
    const indent = Math.min(row.depth * INDENT_STEP, Math.max(0, width_ - CARD_MARGIN_TOTAL - MIN_INDENTED_CARD_WIDTH));
    const cw = Math.max(MIN_CARD_WIDTH, width_ - CARD_MARGIN_TOTAL - indent);
    const inner = cw - BODY_FRAME;
    const pad = [seg(CARD_MARGIN + ' '.repeat(indent))];
    const edge = (t) => seg(t, border, bg);
    const push = (segs) => lines.push(cardLine(idx, pad.concat(segs)));

    const time = formatDuration(runTime(s, live, now));
    const tok = compactNumber(totalTokens(s.tokens));
    const glyph = G[status];
    const name = s.agent || '?';
    const budget = cw - CARD_TOP_FIXED - MIN_FILL - width(glyph);
    const tokenMeta = ' · ' + tok;
    let withTok = false;
    let chip = null;
    if (shortModel(s.model)) {
      chip = modelChip(s.model, budget - width(name) - width(time) - width(tokenMeta), T, bg);
      if (chip) withTok = true;
      else chip = modelChip(s.model, budget - width(name) - width(time), T, bg);
    } else {
      withTok = budget - width(name) >= width(time) + width(tokenMeta);
    }
    if (!chip && shortModel(s.model)) withTok = false;
    const rightWidth = width(time) + (withTok ? width(tokenMeta) : 0) + (chip ? chip.width : 0);
    const agent = truncate(name, Math.max(1, budget - rightWidth));
    const fill = '─'.repeat(Math.max(MIN_FILL, cw - CARD_TOP_FIXED - width(glyph) - width(agent) - rightWidth));
    push([
      edge(TOP_LEFT_CAP), seg(glyph + GLYPH_GAP, STATUS_COLOR[status], bg), seg(agent, sel ? T.accent2 : T.text, bg, true),
      edge(FILL_GAP + fill + FILL_GAP), seg(time, dimmed ? T.muted : T.text, bg),
      ...(withTok ? [seg(' · ', T.faint, bg), seg(tok, T.muted, bg)] : []),
      ...(chip ? chip.segs : []), edge(CARD_TOP_RIGHT_CAP),
    ]);

    const body = (segs) => push([edge(BODY_LEFT), ...segs, seg(' '.repeat(Math.max(0, inner - segsWidth(segs))), null, bg), edge(BODY_RIGHT)]);
    let title = wrap(s.title || s.id, inner);
    if (title.length > 2) title = [title[0], truncate(title.slice(1).join(' '), inner)];
    for (const t of title) body([seg(t, dimmed && !sel ? T.muted : T.text, bg, sel)]);

    if (live) {
      const blocked = status === 'blocked';
      const lead = blocked ? G.ask : G.spin[Math.floor(now / SPIN_MS) % G.spin.length];
      const act = blocked ? 'waiting for permission/answer' : (summarizeTool(state.activity.get(s.id)) || 'working…');
      body([seg(lead + ' ', blocked ? T.yellow : T.accent2, bg), seg(truncate(act, inner - width(lead) - 1), blocked ? T.yellow : T.muted, bg)]);
    }
    const bar = contextLine(usages && usages.get(s.id), inner);
    if (bar.length) body(bar.map((g) => seg(g.text, g.fg, bg, g.bold)));
    push([edge(BOTTOM_LEFT_CAP + '─'.repeat(Math.max(0, cw - BOTTOM_FIXED)) + BOTTOM_RIGHT_CAP)]);
  });
  return lines;
}

function rootStatus(state) {
  const root = state && state.root;
  if (!root) return 'idle';
  if (state.blocked.has(root.id)) return 'blocked';
  return state.active.has(root.id) ? 'running' : 'idle';
}

function renderGroupCard(g, width_, now, selected, G, offset, usages) {
  const T = THEME;
  const st = rootStatus(g.data);
  const glyph = G[st];
  const border = g.focused ? T.accent : st === 'blocked' ? T.yellow : T.faint;
  const cw = Math.max(MIN_GROUP_WIDTH, width_ - CARD_MARGIN_TOTAL);
  const betweenWalls = cw - 2 * width(WALL);
  const inner = betweenWalls - 2 * width(GROUP_TEXT_GAP);
  const edge = (t) => seg(t, border);
  const lines = [];
  const wrapLine = (line) => {
    const pad = Math.max(0, betweenWalls - segsWidth(line.segs));
    const segs = [seg(CARD_MARGIN), edge(WALL), ...line.segs, seg(' '.repeat(pad)), edge(WALL)];
    lines.push(belongsToRow(line) ? cardLine(line.row, segs) : chromeLine(segs));
  };

  const name = g.agent || 'opencode';
  const budget = cw - GROUP_TOP_FIXED - MIN_FILL - width(glyph);
  const chip = modelChip(g.data && g.data.root && g.data.root.model, budget - width(name), T, null);
  const rightWidth = chip ? chip.width : 0;
  const agent = truncate(name, Math.max(1, budget - rightWidth));
  const fill = '─'.repeat(Math.max(MIN_FILL, cw - GROUP_TOP_FIXED - width(glyph) - width(agent) - rightWidth));
  lines.push(chromeLine([seg(CARD_MARGIN), edge(TOP_LEFT_CAP), seg(glyph + GLYPH_GAP, st === 'idle' ? T.muted : STATUS_COLOR[st]),
    seg(agent, g.focused ? T.accent : T.text, null, true), edge(FILL_GAP + fill), ...(chip ? chip.segs : []), edge(GROUP_TOP_RIGHT_CAP)]));
  if (g.title) wrapLine(chromeLine([seg(GROUP_TEXT_GAP), seg(truncate(g.title, inner), T.muted)]));
  const rootBar = contextLine(usages && g.data && usages.get(g.data.rootId), inner);
  if (rootBar.length) wrapLine(chromeLine([seg(GROUP_TEXT_GAP), ...rootBar]));

  if (g.data && g.rows.length) {
    for (const l of renderBody(g.data, g.rows, betweenWalls, now, selected, G, offset, g.shownId, usages)) wrapLine(l);
  } else {
    wrapLine(chromeLine([seg(GROUP_TEXT_GAP), seg(truncate(g.notice || 'No subagents yet', inner), T.muted)]));
  }
  lines.push(chromeLine([seg(CARD_MARGIN), edge(BOTTOM_LEFT_CAP + '─'.repeat(Math.max(0, cw - BOTTOM_FIXED)) + BOTTOM_RIGHT_CAP)]));
  return lines;
}

function renderGroups(groups, width_, now, selected, G, usages) {
  const lines = [];
  let offset = 0;
  groups.forEach((g, i) => {
    if (i) lines.push(chromeLine([]));
    lines.push(...renderGroupCard(g, width_, now, selected, G, offset, usages));
    if (g.data) offset += g.rows.length;
  });
  return lines;
}

function renderFooter(width_, message) {
  const T = THEME;
  const rule = [seg(' ' + '─'.repeat(Math.max(0, width_ - 2)), T.faint)];
  if (message) return [rule, [seg(' '), seg(truncate(message, width_ - 1), T.yellow)]];
  const keys = [['↑↓', 'select'], ['⏎', 'parent'], ['p', 'pane'], ['q', 'close']];
  const build = (sep, labels) => {
    const line = [seg(' ')];
    keys.forEach(([key, label], i) => {
      if (i) line.push(seg(sep, T.faint));
      line.push(seg(key, T.accent2));
      if (labels[i]) line.push(seg(' ' + label, T.muted));
    });
    return line;
  };
  const all = [true, true, true, true], none = [false, false, false, false];
  const variants = [build(' · ', all), build('  ', all), build('  ', [false, true, true, true]), build('  ', none)];
  return [rule, variants.find((l) => segsWidth(l) <= width_) || variants[variants.length - 1]];
}

function noticeLine(text, width_) { return [seg(' ' + truncate(text, width_ - 1), THEME.muted)]; }

function scrollFor(lines, selected, height, prevOffset) {
  if (height <= 0 || selected < 0) return 0;
  let first = -1, last = -1;
  lines.forEach((l, i) => { if (belongsToRow(l) && l.row === selected) { if (first < 0) first = i; last = i; } });
  let off = Math.min(prevOffset || 0, Math.max(0, lines.length - height));
  if (first < 0) return off;
  const hasRowBefore = lines.slice(0, first).some(belongsToRow);
  const hasRowAfter = lines.slice(last + 1).some(belongsToRow);
  let top = first, bottom = last;
  while (top > 0 && !belongsToRow(lines[top - 1]) && (!hasRowBefore || top === first) && bottom - top + 1 < height) top--;
  if (!hasRowAfter) bottom = lines.length - 1;
  if (!hasRowBefore && bottom - top + 1 <= height) top = 0;
  if (top < off) off = top;
  if (bottom >= off + height) off = Math.min(first, bottom - height + 1);
  return Math.max(0, off);
}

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


// herdr split ids look like "split_<n>_root" or "split_<n>_0110" (0 = first child, 1 = second).
function splitIdToPath(id) {
  const m = /^split_\d+_(root|[01]+)$/.exec(String(id));
  if (!m) return null;
  return m[1] === 'root' ? [] : Array.from(m[1]).map((c) => c === '1');
}

function rightSplitPathOf(layout, paneId) {
  if (!layout) return null;
  const pane = (layout.panes || []).find((p) => p.pane_id === paneId);
  if (!pane) return null;
  const r = pane.rect;
  const cands = (layout.splits || []).filter((s) => s.direction === 'right' && s.rect &&
    s.rect.y === r.y && s.rect.height === r.height &&
    s.rect.x + s.rect.width === r.x + r.width && s.rect.x < r.x);
  cands.sort((a, b) => a.rect.width - b.rect.width);
  return cands.length ? splitIdToPath(cands[0].id) : null;
}

const MIN_SPLIT_RATIO = 0.3;
const MAX_SPLIT_RATIO = 0.85;

// herdr cannot split the tab root, so this is as far right as a new pane can go.
function rightEdgeSplit(layout, share) {
  const panes = (layout && layout.panes) || [];
  if (!panes.length) return null;
  const right = (p) => p.rect.x + p.rect.width;
  const edge = Math.max(...panes.map(right));
  const touchesRightEdge = (p) => right(p) === edge;
  const tallestThenTopmost = (a, b) => b.rect.height - a.rect.height || a.rect.y - b.rect.y;
  const pane = panes.filter(touchesRightEdge).sort(tallestThenTopmost)[0];
  const total = (layout.area && layout.area.width) || edge;
  const ratio = 1 - (share * total) / pane.rect.width;
  return { paneId: pane.pane_id, ratio: Math.min(MAX_SPLIT_RATIO, Math.max(MIN_SPLIT_RATIO, ratio)) };
}

function navSocketPath(paneId, runtimeDir) {
  return (runtimeDir || '/tmp') + '/opencode-nav-' + String(paneId).replace(/[^A-Za-z0-9_-]/g, '_') + '.sock';
}

module.exports = {
  compactNumber, formatDuration, totalTokens, sessionStatus, runTime, summarizeTool, latestToolFromMessages,
  flattenTree, activeRows, countStatuses, truncate, wrap, width, renderHeader, renderBody, renderGroups, renderFooter, noticeLine, scrollFor, segsToAnsi, segsToPlain,
  contextBar, contextLine, belongsToRow, glyphSet, THEME,
  navSocketPath, rightEdgeSplit, splitIdToPath, rightSplitPathOf,
};
