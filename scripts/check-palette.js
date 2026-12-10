#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const { THEME } = require(path.join(root, 'config/herdr/subagents-panel/model.js'));
const toml = fs.readFileSync(path.join(root, 'config/herdr/config.toml'), 'utf8');

const PAIRS = [
  ['accent', 'accent'],
  ['bg', 'sidebar_bg'],
  ['activeRow', 'active_row_bg'],
  ['selection', 'selection_bg'],
  ['red', 'red'],
];

const table = toml.match(/^[ \t]*\[[ \t]*theme\.custom[ \t]*\][ \t]*(?:#.*)?\r?\n((?:(?![ \t]*\[).*(?:\r?\n|$))*)/m);
if (!table) {
  console.error('missing [theme.custom] table in config/herdr/config.toml');
  process.exit(1);
}

const custom = {};
for (const m of table[1].matchAll(/^\s*(\w+)\s*=\s*(["'])(#[0-9a-fA-F]{6})\2/gm)) custom[m[1]] = m[3].toLowerCase();

const toHex = (rgb) => '#' + rgb.map((n) => n.toString(16).padStart(2, '0')).join('');

let failed = false;
for (const [key, tomlKey] of PAIRS) {
  if (!THEME[key]) {
    console.error(`MISSING THEME.${key} in model.js`);
    failed = true;
    continue;
  }
  if (!custom[tomlKey]) {
    console.error(`MISSING ${tomlKey} in [theme.custom]`);
    failed = true;
    continue;
  }
  const js = toHex(THEME[key]);
  const ok = js === custom[tomlKey];
  console.log(`${ok ? 'ok      ' : 'MISMATCH'} ${key} / ${tomlKey}: model.js ${js}, config.toml ${custom[tomlKey]}`);
  if (!ok) failed = true;
}
process.exit(failed ? 1 : 0);
