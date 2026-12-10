// Nav socket: $XDG_RUNTIME_DIR (or /tmp)/opencode-nav-<HERDR_PANE_ID>.sock, mode 0600,
//    pane id with characters outside [A-Za-z0-9_-] replaced by "_".
//    Protocol: one JSON object per line, {"sessionID":"ses_..."}; each line is
//    answered with {"ok":true} or {"ok":false,"error":"..."}. The line
//    {"current":true} is answered with {"ok":true,"sessionID":"ses_..."|null},
//    the session the TUI shows now (the panel uses it to toggle back).

import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const SOURCE = "user:opencode-context";
const AGENT = "opencode";
const TOKEN = "context";
const LEGACY_TOKENS = [
  ...Array.from({ length: 6 }, (_, i) => [`sub${i + 1}`, `sub${i + 1}_title`]).flat(),
  "sub_more",
];
const ROUTE_POLL_MS = 500;
const DEBOUNCE_MS = 750;
const KEEPALIVE_MS = 5 * 60_000;
const TTL_MS = 15 * 60_000;
const SESSION_ID = /^ses_[A-Za-z0-9]+$/;
const MAX_LINE = 4096;
const REFRESH_EVENTS = new Set([
  "session.usage.updated",
  "session.usage.recorded",
  "session.execution.succeeded",
  "session.execution.failed",
  "session.execution.interrupted",
  "session.compacted",
]);

let seq = Date.now() * 1000;

function report(tokens) {
  const paneId = process.env.HERDR_PANE_ID;
  const socketPath = process.env.HERDR_SOCKET_PATH;
  if (!paneId || !socketPath || !Object.keys(tokens).length) return Promise.resolve();
  const endpoint = process.platform === "win32" ? `\\\\.\\pipe\\${socketPath}` : socketPath;
  const live = Object.values(tokens).some((value) => value !== null);
  const request = {
    id: `${SOURCE}:${Date.now()}`,
    method: "pane.report_metadata",
    params: {
      pane_id: paneId,
      source: SOURCE,
      agent: AGENT,
      seq: ++seq,
      tokens,
      ...(live ? { ttl_ms: TTL_MS } : {}),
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

function navSocketPath(paneId) {
  const dir = process.env.XDG_RUNTIME_DIR || "/tmp";
  return path.join(dir, `opencode-nav-${String(paneId).replace(/[^A-Za-z0-9_-]/g, "_")}.sock`);
}

function alive(file) {
  return new Promise((resolve) => {
    const probe = net.createConnection(file);
    const finish = (result) => {
      clearTimeout(timer);
      probe.destroy();
      resolve(result);
    };
    const timer = setTimeout(() => finish(true), 500);
    timer.unref?.();
    probe.on("connect", () => finish(true));
    probe.on("error", () => finish(false));
  });
}

function navServer(file, navigate, current) {
  let closed = false;
  let owned = false;
  const server = net.createServer((conn) => {
    let buffer = "";
    const reply = (body) => conn.writable && conn.write(`${JSON.stringify(body)}\n`);
    const handle = (line) => {
      if (!line.trim()) return;
      let request;
      try {
        request = JSON.parse(line);
      } catch {
        return reply({ ok: false, error: "invalid JSON" });
      }
      if (request?.current === true) {
        try {
          return reply({ ok: true, sessionID: current() ?? null });
        } catch (error) {
          return reply({ ok: false, error: String(error?.message ?? error) });
        }
      }
      const sessionID = request?.sessionID;
      if (typeof sessionID !== "string" || !SESSION_ID.test(sessionID)) {
        return reply({ ok: false, error: "invalid sessionID" });
      }
      try {
        navigate(sessionID);
        reply({ ok: true });
      } catch (error) {
        reply({ ok: false, error: String(error?.message ?? error) });
      }
    };
    conn.setEncoding("utf8");
    conn.on("data", (chunk) => {
      buffer += chunk;
      let index;
      while ((index = buffer.indexOf("\n")) !== -1) {
        handle(buffer.slice(0, index));
        buffer = buffer.slice(index + 1);
      }
      if (buffer.length > MAX_LINE) {
        reply({ ok: false, error: "line too long" });
        conn.end();
      }
    });
    conn.on("end", () => {
      if (buffer) handle(buffer);
      buffer = "";
    });
    conn.on("error", () => {});
  });
  server.on("error", () => {});

  (async () => {
    if (fs.existsSync(file)) {
      if (await alive(file)) return;
      try {
        fs.unlinkSync(file);
      } catch {}
    }
    if (closed) return;
    server.listen(file, () => {
      owned = true;
      try {
        fs.chmodSync(file, 0o600);
      } catch {}
      if (closed) close();
    });
  })().catch(() => {});

  function close() {
    closed = true;
    server.close();
    if (owned) {
      owned = false;
      try {
        fs.unlinkSync(file);
      } catch {}
    }
  }
  return close;
}

function routeSession(api) {
  const route = api.ui.router.current();
  return route?.type === "session" ? route.sessionID : undefined;
}

function setupNavOnly(api, navId) {
  if (process.platform === "win32") return;
  let disposed = false;
  const closeNav = navServer(
    navSocketPath(navId),
    (sessionID) => {
      if (disposed) throw new Error("plugin disposed");
      api.ui.router.navigate({ type: "session", sessionID });
    },
    () => routeSession(api),
  );
  return () => {
    disposed = true;
    closeNav();
  };
}

function navIdFromEnv() {
  const navId = process.env.OPENCODE_NAV_ID;
  return navId && /^[A-Za-z0-9_-]+$/.test(navId) ? navId : undefined;
}

function inHerdrPane() {
  return process.env.HERDR_ENV === "1" && !!process.env.HERDR_SOCKET_PATH && !!process.env.HERDR_PANE_ID;
}

function setup(api) {
  const navId = navIdFromEnv();
  if (navId) return setupNavOnly(api, navId);
  if (!inHerdrPane()) return undefined;

  let disposed = false;
  let selected;
  let generation = 0;
  let last;
  let debounce;
  let chain = report(Object.fromEntries(LEGACY_TOKENS.map((key) => [key, null]))).catch(() => {});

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
    chain = chain.then(() => report({ [TOKEN]: value })).catch(() => {});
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

  const keepalive = setInterval(() => {
    if (last) chain = chain.then(() => report({ [TOKEN]: last })).catch(() => {});
  }, KEEPALIVE_MS);
  keepalive.unref?.();

  const poll = setInterval(syncRoute, ROUTE_POLL_MS);
  syncRoute();

  const closeNav =
    process.platform === "win32"
      ? () => {}
      : navServer(
          navSocketPath(process.env.HERDR_PANE_ID),
          (sessionID) => {
            if (disposed) throw new Error("plugin disposed");
            api.ui.router.navigate({ type: "session", sessionID });
          },
          () => routeSession(api),
        );

  return () => {
    disposed = true;
    clearTimeout(debounce);
    clearInterval(poll);
    clearInterval(keepalive);
    unsubscribe();
    closeNav();
    void report({ [TOKEN]: null });
  };
}

export default {
  id: "user.herdr-context",
  setup,
};
