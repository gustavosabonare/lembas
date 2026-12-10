#!/usr/bin/env bash
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
exec node - "$root/config/herdr/subagents-panel/model.js" <<'JS'
const M = require(process.argv[2]);
const mkGroup = (n, tag) => {
  const rows = [];
  for (let i = 0; i < n; i++) rows.push({ depth: i % 2, session: { id: tag + i, title: 'task ' + i, agent: 'a', time: { created: 0 } } });
  const data = { root: { id: tag + 'root', title: 'root', agent: 'build' }, rootId: tag + 'root', active: new Set(), blocked: new Set(), activity: new Map() };
  return { agent: 'build', title: 'root ' + tag, data, rows, notice: '', focused: false };
};
let fail = 0;
for (const [label, counts] of [['one group', [30]], ['three groups', [12, 15, 9]]]) {
  for (const H of [8, 15, 24]) {
    const blocks = counts.map((n, i) => mkGroup(n, 'g' + i + '-'));
    const total = counts.reduce((a, b) => a + b, 0);
    const offFor = (sel) => {
      const ls = M.renderGroups(blocks, 60, 0, sel, M.glyphSet("nerd"), new Map());
      let o = 0;
      for (let k = 0; k <= sel; k++) o = M.scrollFor(ls, k, H, o);
      return { o, ls };
    };
    const topLs = M.renderGroups(blocks, 60, 0, 0, M.glyphSet("nerd"), new Map());
    let top = offFor(total - 1).o;
    for (let k = total - 1; k >= 0; k--) top = M.scrollFor(topLs, k, H, top);
    const bot = offFor(total - 1);
    const visible = (r) => { const ls = offFor(r); const idxs = []; ls.ls.forEach((l, i) => { if (l.row === r) idxs.push(i); }); return idxs.every((i) => i >= ls.o && i < ls.o + H); };
    let cursorOk = true;
    for (let r = 0; r < total; r++) if (!visible(r)) cursorOk = false;
    const ok = top === 0 && bot.o === Math.max(0, bot.ls.length - H) && cursorOk;
    if (!ok) fail = 1;
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + label + ' H=' + H + ': top offset ' + top + ' (want 0), bottom offset ' + bot.o + ' (want ' + Math.max(0, bot.ls.length - H) + '), cursor visible ' + cursorOk);
  }
}
const report = (ok, text) => { if (!ok) fail = 1; console.log((ok ? 'PASS ' : 'FAIL ') + text); };
const G = M.glyphSet('nerd');
const emptyCard = (i) => ({ agent: 'build', title: 'root ' + i, data: null, rows: [], notice: 'No active subagents · h shows 4 inactive', focused: false });
for (const H of [8, 15, 24]) {
  const ls = M.renderGroups(Array.from({ length: 10 }, (_, i) => emptyCard(i)), 60, 0, -1, G, new Map());
  const max = Math.max(0, ls.length - H);
  const wheel = (from, delta, n) => { let o = from; for (let k = 0; k < n; k++) o = M.scrollBy(ls.length, H, o, delta); return o; };
  const top = wheel(max, -3, 100), bottom = wheel(0, 3, 100);
  const seen = new Set();
  let o = 0;
  for (;;) {
    for (let j = o; j < o + H; j++) seen.add(j);
    const n = M.scrollBy(ls.length, H, o, 1);
    if (n === o) break;
    o = n;
  }
  const reachable = seen.size === ls.length;
  report(max > 0 && top === 0 && bottom === max && o === max && reachable,
    'no-row cards wheel H=' + H + ': top ' + top + ' (want 0), bottom ' + bottom + ' (want ' + max + '), ' + seen.size + '/' + ls.length + ' lines reachable');
}

const mixed = [mkGroup(3, 'm0-'), emptyCard(1), mkGroup(2, 'm2-')];
mixed[2].heading = 'other workspace';
const lsM = M.renderGroups(mixed, 60, 0, 0, G, new Map());
const F = 5;
let hitOk = true;
for (const H of [8, 15, 24]) {
  for (const sc of [0, 3, Math.max(0, lsM.length - H)]) {
    for (let y = F; y < F + H; y++) {
      if (M.lineHit(lsM, sc, F, y) !== lsM[sc + y - F]) hitOk = false;
    }
    if (M.lineHit(lsM, sc, F, F - 1) !== undefined) hitOk = false;
  }
}
hitOk = hitOk && M.lineHit(lsM, lsM.length - 1, F, F + 5) === undefined;
report(hitOk, 'lineHit maps y to the line at scroll + (y - first row) for several offsets');

const rowLines = lsM.filter((l) => l.row != null);
const headingLine = lsM.find((l) => M.segsToPlain(l.segs).includes('other workspace'));
const tagOk = rowLines.length > 0 && rowLines.every((l) => l.card === 0 || l.card === 2) &&
  lsM.filter((l) => l.card === 1).every((l) => l.row == null) &&
  headingLine !== undefined && headingLine.card === undefined;
report(tagOk, 'row lines and outer-card lines carry card; headings and separators do not');

const tagged = lsM.filter((l) => l.card !== undefined).map((l) => l.card);
const distinct = [...new Set(tagged)].sort((a, b) => a - b);
const perBlock = mixed.every((b, i) => {
  const alone = M.renderGroups([Object.assign({}, b, { heading: null })], 60, 0, 0, G, new Map()).length;
  return tagged.filter((c) => c === i).length === alone;
});
const sorted = tagged.every((c, i) => i === 0 || c >= tagged[i - 1]);
report(distinct.join(',') === '0,1,2' && sorted && perBlock,
  'renderGroups card indices 0..n-1 consistent: ' + distinct.join(',') + ', ' + (sorted ? 'contiguous' : 'interleaved') + ', per-block line counts ' + (perBlock ? 'match' : 'differ'));

const mkTreeSession = (id, parentID, status) => ({ id, parentID, agent: id, title: 'task ' + id, time: { created: 0 } });
const mkTreeData = (ids, liveIds) => {
  const sessions = new Map([['root', { id: 'root', title: 'root' }]]);
  for (const id of ids) sessions.set(id, mkTreeSession(id, 'root'));
  return { root: { id: 'root', title: 'root', agent: 'build' }, rootId: 'root', sessions, active: new Set(liveIds), blocked: new Set(), activity: new Map() };
};

{
  const data = mkTreeData(['a', 'b'], ['a']);
  const rows = M.flattenTree(data.sessions, 'root');
  const visible = M.activeRows(data, rows);
  const group = { agent: 'build', title: '', data, rows: visible, notice: '' };
  const ls = M.renderGroups([group], 60, 0, -1, G, new Map(), 'tree', new Set());
  const line = ls.find((l) => l.row === 0);
  const plain = line && M.segsToPlain(line.segs);
  report(!!plain && plain.includes('└─') && !plain.includes('├─'),
    'treeFlags: a lone visible sibling draws └─, not a dangling ├─, once an inactive sibling is hidden');
}

{
  const ids = ['t0', 't1', 't2', 't3', 't4', 't5'];
  const data = mkTreeData(ids, ['t1']);
  const rows = M.flattenTree(data.sessions, 'root');
  const expanded = new Set(['t1', 't3']);
  const group = { agent: 'build', title: 'tree root', data, rows, notice: '' };
  const F = 5;
  let coherent = true;
  for (const H of [8, 15, 24]) {
    for (let sel = 0; sel < ids.length; sel++) {
      const ls = M.renderGroups([group], 60, 0, sel, G, new Map(), 'tree', expanded);
      const rowsOfIdx = (idx) => ls.filter((l) => l.row === idx);
      for (const idx of [0, 1, 2, 3, 4, 5]) {
        const grouped = rowsOfIdx(idx);
        if (!grouped.every(M.belongsToRow)) coherent = false;
      }
      for (const sc of [0, 3, Math.max(0, ls.length - H)]) {
        for (let y = F; y < F + H; y++) {
          if (M.lineHit(ls, sc, F, y) !== ls[sc + y - F]) coherent = false;
        }
      }
    }
  }
  report(coherent, 'tree view: lineHit/belongsToRow stay coherent across scroll offsets with expanded (multi-line) rows');
}

{
  const ids = ['t0', 't1', 't2'];
  const data = mkTreeData(ids, []);
  const rows = M.flattenTree(data.sessions, 'root');
  const expanded = new Set(['t0', 't1', 't2']);
  const group = { agent: 'build', title: '', data, rows, notice: '' };
  const ls = M.renderGroups([group], 60, 0, 1, G, new Map(), 'tree', expanded);
  const markerLines = ls.filter((l) => l.marker);
  const glyphOk = markerLines.length > 0 && markerLines.every((l) => {
    const ch = Array.from(M.segsToPlain(l.segs))[l.marker.from];
    return ch === '▸' || ch === '▾';
  });
  report(glyphOk, 'tree view: marker hit box lands on the ▸/▾ glyph');
}

{
  const ids = ['t0', 't1', 't2'];
  const data = mkTreeData(ids, []);
  const rows = M.flattenTree(data.sessions, 'root');
  const group = { agent: 'build', title: '', data, rows, notice: '' };
  const ls = M.renderGroups([group], 60, 0, 1, G, new Map(), 'tree', new Set());
  const bgAt = (idx) => { const l = ls.find((x) => x.row === idx); return l.segs.find((s) => s.bg).bg; };
  const cursorHighlighted = JSON.stringify(bgAt(1)) === JSON.stringify(M.THEME.selection);
  const othersPlain = [0, 2].every((idx) => { const l = ls.find((x) => x.row === idx); return !l.segs.some((s) => s.bg); });
  report(cursorHighlighted && othersPlain, 'tree view: the keyboard cursor row is highlighted with THEME.selection, other rows are not');
}

{
  const ids = ['t0', 't1'];
  const data = mkTreeData(ids, ['t0']);
  const rows = M.flattenTree(data.sessions, 'root');
  const group = { agent: 'build', title: '', data, rows, notice: '', focused: true };
  const usages = new Map([['root', { window: { measured: 1000, limit: 100000 } }]]);
  const ls = M.renderGroups([group], 60, 5000, -1, G, usages, 'tree', new Set(['root']));
  const rootLine = ls.find((l) => !M.belongsToRow(l) && l.marker);
  const rootOk = !!rootLine && rootLine.card === 0 &&
    Array.from(M.segsToPlain(rootLine.segs))[rootLine.marker.from] === '▾';
  report(rootOk,
    'tree view: the root draws its own marker/status/name line, tagged with its group card (not a subagent row), so clicking it outside the marker reaches the card/focusParent path');
}

{
  const dataA = mkTreeData(['a0'], []);
  const groupA = { agent: 'build', data: dataA, rows: M.flattenTree(dataA.sessions, 'root'), notice: '' };
  const dataB = mkTreeData(['b0'], []);
  const groupB = { agent: 'review', data: dataB, rows: M.flattenTree(dataB.sessions, 'root'), notice: '', heading: 'other workspace' };
  const ls = M.renderGroups([groupA, groupB], 60, 0, -1, G, new Map(), 'tree', new Set());
  const headingIdx = ls.findIndex((l) => M.segsToPlain(l.segs).includes('other workspace'));
  const rootBIdx = ls.findIndex((l, i) => i > headingIdx && !M.belongsToRow(l) && l.marker);
  const ok = headingIdx > 0 && ls[headingIdx].card === undefined && rootBIdx === headingIdx + 1 && ls[rootBIdx].card === 1;
  report(ok, 'tree view: a worktree group heading line precedes its own root line, both tagged to the right group');
}

{
  const counts = { running: 1, blocked: 0, done: 0, failed: 0 };
  let ok = true;
  for (const iconsName of ['nerd', 'plain']) {
    const G2 = M.glyphSet(iconsName);
    for (const viewMode of ['tree', 'cards']) {
      const header = M.renderHeader(counts, '', 60, G2, { viewMode, hideInactive: true, hiddenCount: 0 });
      const btn = header.buttons.view;
      const plain = M.segsToPlain(header.lines[btn.line]);
      const chars = Array.from(plain);
      const expect = viewMode === 'tree' ? G2.treeView : G2.cardsView;
      if (chars[btn.from] !== ' ' || chars[btn.from + 1] !== expect) ok = false;
    }
  }
  report(ok, 'header view button: tree/grid icon from the glyph set sits right after the leading space, inside its hit box, for both icon sets');
}

process.exit(fail);
JS
