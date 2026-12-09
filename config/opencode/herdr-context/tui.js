// OpenCode V2 TUI plugin: reports the current session's context usage to herdr
// as the pane metadata token `context`, e.g. "96K/1M 10%".
// Show it in herdr's Agents sidebar by adding "$context" to [ui.sidebar.agents] rows.
//
// It runs in the TUI process because only the TUI knows its herdr pane
// (HERDR_PANE_ID); the OpenCode server is shared by every pane.
// Data comes from the experimental endpoint
// GET /api/experimental/session/:id/context/usage (window.measured / window.limit).

import net from "node:net";

const SOURCE = "user:opencode-context";
const AGENT = "opencode";
const TOKEN = "context";
const ROUTE_POLL_MS = 500;
const DEBOUNCE_MS = 750;
const KEEPALIVE_MS = 5 * 60_000;
const TTL_MS = 15 * 60_000;
const REFRESH_EVENTS = new Set([
  "session.usage.updated",
  "session.usage.recorded",
  "session.execution.succeeded",
  "session.execution.failed",
  "session.execution.interrupted",
  "session.compacted",
]);

let seq = Date.now() * 1000;

function report(value) {
  const paneId = process.env.HERDR_PANE_ID;
  const socketPath = process.env.HERDR_SOCKET_PATH;
  if (!paneId || !socketPath) return Promise.resolve();
  const endpoint = process.platform === "win32" ? `\\\\.\\pipe\\${socketPath}` : socketPath;
  const request = {
    id: `${SOURCE}:${Date.now()}`,
    method: "pane.report_metadata",
    params: {
      pane_id: paneId,
      source: SOURCE,
      agent: AGENT,
      seq: ++seq,
      tokens: { [TOKEN]: value },
      ...(value === null ? {} : { ttl_ms: TTL_MS }),
    },
  };
  return new Promise((resolve) => {
    const client = net.createConnection(endpoint, () => client.write(`${JSON.stringify(request)}\n`));
    const done = () => {
      clearTimeout(timer);
      client.destroy();
      resolve();
    };
    const timer = setTimeout(done, 500);
    timer.unref?.();
    client.on("data", done);
    client.on("error", done);
    client.on("close", done);
  });
}

function compact(n) {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return `${n}`;
}

function format(window) {
  const used = window?.measured;
  const limit = window?.limit;
  if (typeof used !== "number") return null;
  if (typeof limit !== "number" || limit <= 0) return compact(used);
  return `${compact(used)}/${compact(limit)} ${Math.round((used / limit) * 100)}%`;
}

// The generated client may or may not wrap the body; the body itself is { data }.
function unwrap(result) {
  let value = result;
  for (let i = 0; i < 3 && value && !value.window && value.data; i++) value = value.data;
  return value;
}

function setup(api) {
  if (process.env.HERDR_ENV !== "1" || !process.env.HERDR_SOCKET_PATH || !process.env.HERDR_PANE_ID) return;

  let disposed = false;
  let selected;
  let generation = 0;
  let last;
  let debounce;
  let chain = Promise.resolve();

  function root(id) {
    return (id && api.data.session.root?.(id)) || id;
  }

  function currentSession() {
    const route = api.ui.router.current();
    return route?.type === "session" ? root(route.sessionID) : undefined;
  }

  function send(value) {
    if (value === last) return;
    last = value;
    chain = chain.then(() => report(value)).catch(() => {});
  }

  async function refresh() {
    const sessionID = selected;
    const revision = generation;
    if (!sessionID) return send(null);
    try {
      const result = await api.client.experimental.session.contextUsage(
        { sessionID },
        { signal: AbortSignal.timeout(5_000) },
      );
      if (disposed || revision !== generation) return;
      const text = format(unwrap(result)?.window);
      if (text) send(text);
    } catch {
      // Keep the last value; the next event or route change retries.
    }
  }

  function schedule() {
    clearTimeout(debounce);
    debounce = setTimeout(refresh, DEBOUNCE_MS);
    debounce.unref?.();
  }

  function syncRoute() {
    if (disposed) return;
    const id = currentSession();
    if (id === selected) return;
    selected = id;
    generation += 1;
    if (!id) send(null);
    else schedule();
  }

  const unsubscribe = api.data.listen(({ details: event }) => {
    if (disposed || !REFRESH_EVENTS.has(event?.type)) return;
    syncRoute();
    const id = event.data?.sessionID;
    if (selected && (!id || root(id) === selected)) schedule();
  });

  // Re-send the last value so the TTL never expires while the TUI is alive.
  const keepalive = setInterval(() => {
    if (last) chain = chain.then(() => report(last)).catch(() => {});
  }, KEEPALIVE_MS);
  keepalive.unref?.();

  const poll = setInterval(syncRoute, ROUTE_POLL_MS);
  syncRoute();

  return () => {
    disposed = true;
    clearTimeout(debounce);
    clearInterval(poll);
    clearInterval(keepalive);
    unsubscribe();
    void report(null);
  };
}

export default {
  id: "user.herdr-context",
  setup,
};
