// OpenCode IO: one-shot `opencode api` calls, tree snapshots and the live event stream.
// `opencode api` connects to the shared background service by itself (no credentials read here).
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, spawn } = require('child_process');
const { latestToolFromMessages } = require('./model');

function resolveOpencode() {
  for (const dir of (process.env.PATH || '').split(':')) {
    if (!dir) continue;
    const p = path.join(dir, 'opencode');
    try { fs.accessSync(p, fs.constants.X_OK); return p; } catch {}
  }
  return path.join(os.homedir(), '.opencode', 'bin', 'opencode');
}

const OPENCODE = resolveOpencode();

// GET a path (query string included in the path; `--param` is ignored in this form).
function api(urlPath) {
  return new Promise((resolve, reject) => {
    execFile(OPENCODE, ['api', 'GET', urlPath], { maxBuffer: 64 * 1024 * 1024, timeout: 20000 }, (err, stdout, stderr) => {
      if (err) return reject(new Error('opencode api GET ' + urlPath + ': ' + (stderr || err.message).trim()));
      try { resolve(JSON.parse(stdout)); } catch (e) { reject(new Error('bad JSON from ' + urlPath)); }
    });
  });
}

// Run async fn over items with limited concurrency.
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

const PAGE = 100;

// Direct children of a session (all pages).
async function children(id) {
  const all = [];
  let cursor = null;
  for (let guard = 0; guard < 50; guard++) {
    let p = '/api/session?parentID=' + encodeURIComponent(id) + '&limit=' + PAGE;
    if (cursor) p += '&cursor=' + encodeURIComponent(cursor);
    const res = await api(p);
    const data = (res.data || []).filter((s) => s.parentID === id);
    all.push(...data);
    cursor = res.cursor && res.cursor.next;
    if (!cursor || (res.data || []).length < PAGE) break;
  }
  return all;
}

const loc = (dir) => 'location%5Bdirectory%5D=' + encodeURIComponent(dir);

// Full snapshot of a root session and all its descendants.
// Returns { root, sessions: Map, active: Set, blocked: Set, activity: Map }
async function snapshot(rootId) {
  const [root, activeRes] = await Promise.all([api('/api/session/' + encodeURIComponent(rootId)), api('/api/session/active')]);
  const sessions = new Map([[rootId, root.data]]);
  // Breadth-first: one level at a time, children fetched in parallel.
  let level = [rootId];
  while (level.length) {
    const lists = await mapLimit(level, 6, (id) => children(id).catch(() => []));
    level = [];
    for (const s of lists.flat()) {
      if (sessions.has(s.id)) continue;
      sessions.set(s.id, s);
      level.push(s.id);
    }
  }
  const active = new Set(Object.keys((activeRes && activeRes.data) || {}).filter((id) => sessions.has(id)));

  // Pending permissions and forms (questions) are listed per directory.
  const dirs = [...new Set([...sessions.values()].map((s) => s.location && s.location.directory).filter(Boolean))];
  const blocked = new Set();
  await mapLimit(dirs, 4, async (dir) => {
    const [perms, forms] = await Promise.all([
      api('/api/permission/request?' + loc(dir)).catch(() => ({ data: [] })),
      api('/api/form?' + loc(dir)).catch(() => ({ data: [] })),
    ]);
    for (const r of [...(perms.data || []), ...(forms.data || [])]) if (sessions.has(r.sessionID)) blocked.add(r.sessionID);
  });

  // Latest tool of each running subagent.
  const activity = new Map();
  const running = [...active].filter((id) => id !== rootId);
  await mapLimit(running, 4, async (id) => {
    const res = await api('/api/session/' + encodeURIComponent(id) + '/message?order=desc&limit=10').catch(() => null);
    const tool = res && latestToolFromMessages(res.data);
    if (tool) activity.set(id, tool);
  });

  return { rootId, root: root.data, sessions, active, blocked, activity };
}

const EVENT_TYPES = [
  'session.created', 'session.renamed', 'session.deleted', 'session.usage.updated',
  'session.execution.started', 'session.execution.succeeded', 'session.execution.failed', 'session.execution.interrupted',
  'session.tool.input.started', 'session.tool.called', 'session.tool.success', 'session.tool.failed',
  'permission.asked', 'permission.replied', 'form.created', 'form.replied', 'form.cancelled',
];

// Long-lived SSE stream through `opencode api`. Calls onEvent(evt) per `data:` line and onExit() when it ends.
function eventStream(onEvent, onExit) {
  const p = '/api/event?' + EVENT_TYPES.map((t) => 'types=' + t).join('&');
  const child = spawn(OPENCODE, ['api', 'GET', p], { stdio: ['ignore', 'pipe', 'ignore'] });
  let buf = '';
  child.stdout.on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue; // skips ": heartbeat"
      try { onEvent(JSON.parse(line.slice(5))); } catch {}
    }
  });
  let done = false;
  const finish = () => { if (!done) { done = true; onExit(); } };
  child.on('exit', finish);
  child.on('error', finish);
  return child;
}

module.exports = { OPENCODE, api, snapshot, eventStream };
