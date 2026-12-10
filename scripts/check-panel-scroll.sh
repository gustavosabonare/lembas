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
process.exit(fail);
JS
