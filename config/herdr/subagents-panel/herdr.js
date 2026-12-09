// herdr IO: CLI wrapper, one-shot socket requests and the event subscription.
'use strict';

const net = require('net');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const HERDR = process.env.HERDR_BIN_PATH || 'herdr';
const SOCKET = process.env.HERDR_SOCKET_PATH || path.join(os.homedir(), '.config', 'herdr', 'herdr.sock');

// Run `herdr <args>`; resolves stdout parsed as JSON when possible, else the raw text.
function cli(args) {
  return new Promise((resolve, reject) => {
    execFile(HERDR, args, { timeout: 10000, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error('herdr ' + args.join(' ') + ': ' + (stderr || err.message).trim()));
      try { resolve(JSON.parse(stdout)); } catch { resolve(stdout); }
    });
  });
}

const PLUGIN_ID = process.env.HERDR_PLUGIN_ID || 'subagents-panel';

const paneList = async () => ((await cli(['pane', 'list'])).result || {}).panes || [];
const paneGet = async (id) => ((await cli(['pane', 'get', id])).result || {}).pane || null;
const paneClose = (id) => cli(['pane', 'close', id]);
const paneRename = (id, label) => cli(['pane', 'rename', id, label]);
const paneLayout = async (id) => ((await cli(['pane', 'layout', '--pane', id])).result || {}).layout || null;
const pluginPaneFocus = (id) => cli(['plugin', 'pane', 'focus', id]);

// Open one of this plugin's pane entrypoints as a split of `target` (herdr always splits 50/50).
// env: {KEY: value} passed with --env. Returns the new pane id.
async function pluginPaneSplit(entrypoint, target, direction, focus, env) {
  const args = ['plugin', 'pane', 'open', '--plugin', PLUGIN_ID, '--entrypoint', entrypoint,
    '--placement', 'split', '--target-pane', target, '--direction', direction, focus ? '--focus' : '--no-focus'];
  for (const [k, v] of Object.entries(env || {})) args.push('--env', k + '=' + v);
  const res = await cli(args);
  const pp = res && res.result && res.result.plugin_pane;
  const id = pp && pp.pane && pp.pane.pane_id;
  if (!id) throw new Error('plugin pane open returned no pane id');
  return id;
}

// One request/response over the socket (for methods the CLI does not expose, e.g. layout.set_split_ratio).
function request(method, params) {
  return new Promise((resolve, reject) => {
    const sock = net.connect(SOCKET);
    let buf = '';
    const timer = setTimeout(() => { sock.destroy(); reject(new Error(method + ': timeout')); }, 5000);
    sock.on('connect', () => sock.write(JSON.stringify({ id: 'req_1', method, params }) + '\n'));
    sock.on('data', (d) => {
      buf += d.toString();
      const i = buf.indexOf('\n');
      if (i < 0) return;
      clearTimeout(timer);
      sock.end();
      try {
        const msg = JSON.parse(buf.slice(0, i));
        if (msg.error) reject(new Error(method + ': ' + (msg.error.message || JSON.stringify(msg.error))));
        else resolve(msg.result);
      } catch (e) { reject(e); }
    });
    sock.on('error', (e) => { clearTimeout(timer); reject(e); });
  });
}

const setSplitRatio = (paneId, splitPath, ratio) => request('layout.set_split_ratio', { pane_id: paneId, path: splitPath, ratio });

// Subscribe to events; reconnects on close. onEvent({event, data}); onReconnect() after every (re)subscribe,
// so the caller can re-read state that may have changed while disconnected (also used for lost events).
function subscribe(types, onEvent, onReconnect) {
  let stopped = false;
  let sock = null;
  const connect = () => {
    if (stopped) return;
    let buf = '';
    sock = net.connect(SOCKET);
    sock.on('connect', () => {
      sock.write(JSON.stringify({ id: 'sub_1', method: 'events.subscribe', params: { subscriptions: types.map((type) => ({ type })) } }) + '\n');
    });
    sock.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (msg.id === 'sub_1' && msg.result) onReconnect();
        else if (/lost/.test(String(msg.event || msg.type || ''))) onReconnect(); // events_lost: state must be re-read
        else if (msg.event) onEvent(msg);
      }
    });
    const retry = () => { if (!stopped) setTimeout(connect, 1000); };
    sock.on('close', retry);
    sock.on('error', () => {}); // 'close' follows
  };
  connect();
  return { stop() { stopped = true; if (sock) sock.destroy(); } };
}

module.exports = {
  HERDR, SOCKET, PLUGIN_ID, cli, request, subscribe,
  paneList, paneGet, paneClose, paneRename, paneLayout, pluginPaneFocus, pluginPaneSplit, setSplitRatio,
};
