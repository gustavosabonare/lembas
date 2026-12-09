// OpenCode V2 TUI plugin: reports the current session to herdr as pane metadata
// tokens, for herdr's Agents sidebar ([ui.sidebar.agents] rows):
//
// - `context`: context usage of the session, e.g. "96K/1M 10%". Data comes from
//   the experimental endpoint GET /api/experimental/session/:id/context/usage
//   (window.measured / window.limit).
// - `sub1` .. `sub6`: the session's subagents (all descendant sessions, any
//   depth), in creation order, depth-first, two tokens (two sidebar rows) each:
//   `subN` = "<tree>─ <icon> <agent> · <time> · <tokens>" and
//   `subN_title` = "<tree continuation>  <title>", each at most 80 characters.
//   <time> is the latest execution's duration (live while running, refreshed
//   every 5 s); <tokens> is input + output + reasoning. Either is omitted when
//   unknown.
//   Icons: ◐ working, ! blocked (pending permission or form), ✓ done, ✗ failed
//   or interrupted. The icon always follows "─ " so sidebar rules can match on
//   `contains "─ ◐"` etc. <tree> holds box-drawing connectors (├ └ │); a leading
//   blank is replaced by U+2800 because herdr trims leading whitespace.
//   With more than 6, the oldest done/failed are hidden first, then the oldest
//   working; blocked ones are never hidden unless more than 6 are blocked.
// - `sub_more`: "+N more" when N subagents are hidden ("+N more !" if any
//   hidden one is blocked).
// Unused tokens are cleared with null.
//
// It runs in the TUI process because only the TUI knows its herdr pane
// (HERDR_PANE_ID); the OpenCode server is shared by every pane.

import net from "node:net";

const SOURCE = "user:opencode-context";
const AGENT = "opencode";
const CONTEXT_TOKEN = "context";
const SUB_SLOTS = 6;
const SUB_KEYS = [
  ...Array.from({ length: SUB_SLOTS }, (_, i) => [`sub${i + 1}`, `sub${i + 1}_title`]).flat(),
  "sub_more",
];
const ALL_KEYS = [CONTEXT_TOKEN, ...SUB_KEYS];
const MAX_VALUE = 80;
const ICONS = { working: "◐", blocked: "!", done: "✓", failed: "✗" };
const ROUTE_POLL_MS = 500;
const DEBOUNCE_MS = 750;
const SUB_DEBOUNCE_MS = 300;
// Periodic reconcile: catches cache hydration and status changes without events.
const SUB_RECONCILE_MS = 5_000;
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
const SUB_EVENTS = new Set([
  "session.created",
  "session.updated",
  "session.deleted",
  "session.status",
  "session.execution.started",
  "session.execution.succeeded",
  "session.execution.failed",
  "session.execution.interrupted",
  "permission.asked",
  "permission.replied",
  "form.created",
  "form.replied",
  "form.cancelled",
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

function millis(time) {
  if (typeof time === "number") return time;
  if (time instanceof Date) return time.getTime();
  const parsed = typeof time === "string" ? Date.parse(time) : Number(time);
  return Number.isFinite(parsed) ? parsed : 0;
}

// "45s", "3m12s", "1h05m".
function duration(ms) {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return undefined;
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, "0")}s`;
  return `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
}

// Latest execution: running/blocked count up from time.busy; finished ones use
// time.idle - time.busy. While running, time.idle still holds the previous end.
function elapsedOf(session, state, now) {
  const busy = millis(session?.time?.busy);
  if (!busy) return undefined;
  if (state === "working" || state === "blocked") return now - busy;
  const idle = millis(session?.time?.idle);
  return idle >= busy ? idle - busy : undefined;
}

// Tokens processed by the session: input + output + reasoning (cache reads excluded).
function tokensOf(session) {
  const t = session?.tokens;
  if (!t) return undefined;
  const total = [t.input, t.output, t.reasoning].reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0);
  return total || undefined;
}

function clean(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}

// Counts code points, as herdr's 80-character cap does.
function cut(text, max) {
  const chars = Array.from(text);
  return chars.length <= max ? text : `${chars.slice(0, Math.max(0, max - 1)).join("")}…`;
}

// Pure: turns the descendants of `rootID` into the subN/subN_title/sub_more token map.
// nodes: [{ id, parentID, agent, title, created (ms), state: working|blocked|done|failed,
//           elapsed?: ms, tokens?: number }]
function subTokens(rootID, nodes) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const parentOf = (node) => (node.parentID && byId.has(node.parentID) ? node.parentID : rootID);
  const byAge = (a, b) => a.created - b.created || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  const children = new Map();
  for (const node of [...nodes].sort(byAge)) {
    const parent = parentOf(node);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(node);
  }
  const order = [];
  const seen = new Set([rootID]);
  const walk = (id) => {
    for (const child of children.get(id) ?? []) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      order.push(child);
      walk(child.id);
    }
  };
  walk(rootID);

  // Hide oldest done/failed, then oldest working, then (only if >6 blocked) newest blocked.
  const hidden = new Set();
  let excess = order.length - SUB_SLOTS;
  for (const [states, newestFirst] of [[["done", "failed"], false], [["working"], false], [["blocked"], true]]) {
    if (excess <= 0) break;
    const candidates = order.filter((node) => states.includes(node.state)).sort(byAge);
    if (newestFirst) candidates.reverse();
    for (const node of candidates) {
      if (excess <= 0) break;
      hidden.add(node.id);
      excess -= 1;
    }
  }

  // Connectors over the visible tree: a node hangs from its nearest visible ancestor.
  const visible = order.filter((node) => !hidden.has(node.id));
  const visibleParent = new Map();
  const visibleChildren = new Map();
  for (const node of visible) {
    let parent = parentOf(node);
    while (parent !== rootID && hidden.has(parent)) parent = parentOf(byId.get(parent));
    visibleParent.set(node.id, parent);
    if (!visibleChildren.has(parent)) visibleChildren.set(parent, []);
    visibleChildren.get(parent).push(node.id);
  }
  const isLast = (id) => {
    const siblings = visibleChildren.get(visibleParent.get(id));
    return siblings[siblings.length - 1] === id;
  };
  const prefixes = new Map([[rootID, ""]]);
  const prefix = (id) => {
    if (!prefixes.has(id)) {
      const parent = visibleParent.get(id);
      prefixes.set(id, parent === rootID ? "" : prefix(parent) + (isLast(parent) ? "  " : "│ "));
    }
    return prefixes.get(id);
  };

  const tokens = Object.fromEntries(SUB_KEYS.map((key) => [key, null]));
  // herdr trims leading whitespace: keep indentation with a braille blank.
  const keepIndent = (value) => (/^\s/.test(value) ? `⠀${value.slice(1)}` : value);
  visible.forEach((node, index) => {
    const meta = [duration(node.elapsed), node.tokens > 0 ? compact(node.tokens) : undefined].filter(Boolean);
    // Line 1: connector, icon, agent, time, tokens.
    const head = `${prefix(node.id)}${isLast(node.id) ? "└" : "├"}─ ${ICONS[node.state] ?? ICONS.working} `;
    tokens[`sub${index + 1}`] = keepIndent(cut(head + [clean(node.agent) || "subagent", ...meta].join(" · "), MAX_VALUE));
    // Line 2: the title, under the node, keeping the vertical lines of its
    // later siblings and of its own visible children.
    // Columns: sibling line under "├", child line above the children's
    // connectors, text under the agent name.
    const children = visibleChildren.get(node.id)?.length ? "│" : " ";
    const indent = `${prefix(node.id)}${isLast(node.id) ? " " : "│"} ${children}  `;
    tokens[`sub${index + 1}_title`] = keepIndent(cut(indent + (clean(node.title) || node.id), MAX_VALUE));
  });
  if (hidden.size) {
    const blocked = [...hidden].some((id) => byId.get(id).state === "blocked");
    tokens.sub_more = `+${hidden.size} more${blocked ? " !" : ""}`;
  }
  return tokens;
}

function setup(api) {
  if (process.env.HERDR_ENV !== "1" || !process.env.HERDR_SOCKET_PATH || !process.env.HERDR_PANE_ID) return;

  let disposed = false;
  let selected;
  let generation = 0;
  let debounce;
  let subDebounce;
  let chain = Promise.resolve();
  // Last value sent per token (null or absent = cleared).
  const shown = new Map();
  // Sessions seen in session.created events, in case the cache lags.
  const tracked = new Map();
  // Latest execution event per session: "running" | outcome.
  const executions = new Map();
  // Blocker deltas from events, kept until the permission/form cache agrees:
  // key "<kind>:<requestID>" -> { id, kind, present }.
  const pending = new Map();

  function info(id) {
    return api.data.session.get?.(id) ?? tracked.get(id);
  }

  function root(id) {
    const visited = new Set();
    while (id && !visited.has(id)) {
      visited.add(id);
      const session = info(id);
      if (!session) return api.data.session.root?.(id) || id;
      if (!session.parentID) return id;
      id = session.parentID;
    }
    return id;
  }

  function currentSession() {
    const route = api.ui.router.current();
    return route?.type === "session" ? root(route.sessionID) : undefined;
  }

  // Sends only the tokens whose value changed, in one request, through one queue.
  function update(tokens) {
    const changes = {};
    for (const [key, value] of Object.entries(tokens)) {
      if ((shown.get(key) ?? null) === value) continue;
      changes[key] = value;
      shown.set(key, value);
    }
    if (Object.keys(changes).length) chain = chain.then(() => report(changes)).catch(() => {});
  }

  const clearSubs = () => update(Object.fromEntries(SUB_KEYS.map((key) => [key, null])));

  async function refresh() {
    const sessionID = selected;
    const revision = generation;
    if (!sessionID) return update({ [CONTEXT_TOKEN]: null });
    try {
      const result = await api.client.experimental.session.contextUsage(
        { sessionID },
        { signal: AbortSignal.timeout(5_000) },
      );
      if (disposed || revision !== generation) return;
      const text = format(unwrap(result)?.window);
      if (text) update({ [CONTEXT_TOKEN]: text });
    } catch {
      // Keep the last value; the next event or route change retries.
    }
  }

  function blockedIn(ids) {
    const blocked = new Set();
    for (const id of ids) {
      for (const kind of ["permission", "form"]) {
        const items = api.data.session[kind]?.list?.(id);
        const hydrated = Array.isArray(items);
        const present = new Set(hydrated ? items.map((item) => item.id) : []);
        for (const [key, change] of pending) {
          if (change.id !== id || change.kind !== kind) continue;
          const requestID = key.slice(kind.length + 1);
          if (hydrated && present.has(requestID) === change.present) pending.delete(key);
          else if (change.present) present.add(requestID);
          else present.delete(requestID);
        }
        if (present.size) blocked.add(id);
      }
    }
    return blocked;
  }

  function stateOf(id, session, blocked) {
    if (blocked.has(id)) return "blocked";
    const execution = executions.get(id);
    if (api.data.session.status?.(id) === "running" || execution === "running") return "working";
    const outcome = execution ?? session?.outcome;
    // No outcome yet: still starting, unless it already ran (time.busy) and
    // stopped without recording one (e.g. the server was killed mid-run).
    if (!outcome) return session?.time?.busy ? "failed" : "working";
    return outcome === "succeeded" ? "done" : "failed";
  }

  function refreshSubs() {
    if (disposed) return;
    const rootID = selected;
    if (!rootID) return clearSubs();
    const ids = new Set(api.data.session.family?.(rootID) ?? []);
    for (const id of tracked.keys()) if (root(id) === rootID) ids.add(id);
    ids.delete(rootID);
    const blocked = blockedIn(ids);
    const now = Date.now();
    const nodes = [...ids].map((id) => {
      const session = info(id);
      const state = stateOf(id, session, blocked);
      return {
        id,
        parentID: session?.parentID,
        agent: session?.agent,
        title: session?.title,
        created: millis(session?.time?.created),
        state,
        elapsed: elapsedOf(session, state, now),
        tokens: tokensOf(session),
      };
    });
    update(subTokens(rootID, nodes));
  }

  function schedule() {
    clearTimeout(debounce);
    debounce = setTimeout(refresh, DEBOUNCE_MS);
    debounce.unref?.();
  }

  function scheduleSubs() {
    clearTimeout(subDebounce);
    subDebounce = setTimeout(refreshSubs, SUB_DEBOUNCE_MS);
    subDebounce.unref?.();
  }

  function syncRoute() {
    if (disposed) return;
    const id = currentSession();
    if (id === selected) return;
    selected = id;
    generation += 1;
    executions.clear();
    pending.clear();
    clearSubs();
    if (!id) {
      clearTimeout(subDebounce);
      update({ [CONTEXT_TOKEN]: null });
    } else {
      schedule();
      refreshSubs();
    }
  }

  function receive(event) {
    const data = event.data ?? {};
    const id = event.type === "form.created" ? data.form?.sessionID : data.sessionID;
    if (event.type === "session.created" && id) {
      const session = data.info ?? data;
      tracked.set(id, {
        id,
        parentID: session.parentID,
        agent: session.agent,
        title: session.title,
        time: session.time ?? { created: Date.now() },
      });
    }
    if (event.type === "session.deleted") {
      tracked.delete(id);
      executions.delete(id);
      for (const [key, change] of pending) if (change.id === id) pending.delete(key);
      if (selected) scheduleSubs();
      return;
    }
    if (!selected || !id || root(id) !== selected) return;
    const blocker = (kind, requestID, present) => {
      if (typeof requestID === "string") pending.set(`${kind}:${requestID}`, { id, kind, present });
    };
    switch (event.type) {
      case "permission.asked":
        blocker("permission", data.id, true);
        break;
      case "permission.replied":
        blocker("permission", data.requestID, false);
        break;
      case "form.created":
        blocker("form", data.form?.id, true);
        break;
      case "form.replied":
      case "form.cancelled":
        blocker("form", data.id, false);
        break;
      case "session.execution.started":
        executions.set(id, "running");
        break;
      case "session.execution.succeeded":
        executions.set(id, "succeeded");
        break;
      case "session.execution.failed":
        executions.set(id, "failed");
        break;
      case "session.execution.interrupted":
        executions.set(id, "interrupted");
        break;
    }
    scheduleSubs();
  }

  const unsubscribe = api.data.listen(({ details: event }) => {
    if (disposed || !event) return;
    const refreshes = REFRESH_EVENTS.has(event.type);
    const subs = SUB_EVENTS.has(event.type);
    if (!refreshes && !subs) return;
    syncRoute();
    if (subs) receive(event);
    const id = event.data?.sessionID;
    if (refreshes && selected && (!id || root(id) === selected)) schedule();
  });

  // Re-send every shown value so the TTL never expires while the TUI is alive.
  const keepalive = setInterval(() => {
    const live = Object.fromEntries([...shown].filter(([, value]) => value !== null));
    chain = chain.then(() => report(live)).catch(() => {});
  }, KEEPALIVE_MS);
  keepalive.unref?.();

  const reconcile = setInterval(() => selected && refreshSubs(), SUB_RECONCILE_MS);
  reconcile.unref?.();

  const poll = setInterval(syncRoute, ROUTE_POLL_MS);
  syncRoute();

  return () => {
    disposed = true;
    clearTimeout(debounce);
    clearTimeout(subDebounce);
    clearInterval(poll);
    clearInterval(keepalive);
    clearInterval(reconcile);
    unsubscribe();
    void report(Object.fromEntries(ALL_KEYS.map((key) => [key, null])));
  };
}

export default {
  id: "user.herdr-context",
  setup,
};
