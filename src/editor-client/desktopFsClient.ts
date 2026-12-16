// The files edition's fs client (ruling 2026-12-11 local folders, LF4, LF17): the same NodeFsClient
// the node page uses, over POSTs to this page's own origin, which the desktop app's main process
// answers. There is no socket, so watch events arrive through a long-poll with a cursor. A refused
// or lost session is a reconnect: a new hello, the watchers dropped, and "closed" then "open", so
// every tree and editor re-watches under the new session the way they do after a node restart.
import { fsError } from "../features/ide/vfs/errors";
import { wireError, type NodeFsClient, type NodeFsState, type WatchMessage } from "../features/ide/vfs/nodeFsClient";

export type FsAnswer = { status: number; body: Record<string, unknown> };

export interface DesktopFsDeps {
  post(body: Record<string, unknown>): Promise<FsAnswer>;
  onState(state: NodeFsState): void;
  /** Main serves a bounded number of files frames (ruling 2026-12-13, LF28): true while it has no place for this one. */
  onCrowded?(crowded: boolean): void;
  /** Waits before a retry after a network failure; injected so tests do not sleep. */
  later?: (run: () => void) => void;
  /** A machine added over SSH (MS26): named in every hello so main scopes the session to it. */
  machine?: string;
}

type FsEvent = { op?: unknown; watch?: unknown; names?: unknown };

export function createDesktopFsClient(deps: DesktopFsDeps): NodeFsClient {
  // Caveat: a fixed 2 s retry; a host that stays down is polled every 2 s until the page closes.
  const later = deps.later ?? ((run) => { setTimeout(run, 2000); });
  const watchers = new Map<number, (message: WatchMessage) => void>();
  const rootListeners = new Set<() => void>();
  const serveListeners = new Set<() => void>();
  let closed = false;
  let after = 0;
  let session: Promise<string>;

  async function hello(): Promise<string> {
    const { status, body } = await deps.post(deps.machine ? { op: "hello", machine: deps.machine } : { op: "hello" });
    deps.onCrowded?.(status === 429);
    if (typeof body.session !== "string") throw fsError("PermissionDenied", undefined, "the files host refused this frame");
    return body.session;
  }

  function open(): void {
    if (closed) return;
    deps.onState("connecting");
    session = hello();
    session.then((id) => {
      if (closed) return;
      after = 0;
      deps.onState("open");
      void poll(id);
    }, () => {
      deps.onState("closed");
      later(open);
    });
  }

  function reopen(): void {
    watchers.clear();
    deps.onState("closed");
    open();
  }

  const notifyRoots = () => { for (const listener of rootListeners) listener(); };
  const notifyServes = () => { for (const listener of serveListeners) listener(); };

  function dispatch(event: FsEvent): void {
    if (event.op === "roots") return notifyRoots();
    if (event.op === "serves") return notifyServes();
    if (event.op === "overflow") {
      for (const listener of watchers.values()) listener({ op: "rescan" });
      notifyServes();
      return notifyRoots();
    }
    const listener = watchers.get(event.watch as number);
    if (event.op === "changed") listener?.({ op: "changed", names: Array.isArray(event.names) ? (event.names as string[]) : [] });
    else if (event.op === "rescan") listener?.({ op: "rescan" });
  }

  async function poll(id: string): Promise<void> {
    while (!closed) {
      let answer: FsAnswer;
      try {
        answer = await deps.post({ op: "events", session: id, after });
      } catch {
        if (!closed) later(() => void poll(id));
        return;
      }
      if (closed) return;
      if (answer.body.ok !== true) return reopen();
      if (typeof answer.body.next === "number") after = answer.body.next;
      for (const event of (answer.body.events as FsEvent[] | undefined) ?? []) dispatch(event);
    }
  }

  open();

  return {
    async request(op, fields) {
      let answer: FsAnswer;
      try {
        answer = await deps.post({ op, session: await session, ...fields });
      } catch {
        throw fsError("Interrupted", undefined, "the files host did not answer");
      }
      if (answer.body.ok === true) return answer.body;
      throw answer.status === 403 ? fsError("PermissionDenied") : wireError(answer.body.error, answer.body.why, answer.body.repair);
    },
    onRootsChanged(listener) {
      rootListeners.add(listener);
      return () => { rootListeners.delete(listener); };
    },
    onServesChanged(listener) {
      serveListeners.add(listener);
      return () => { serveListeners.delete(listener); };
    },
    onWatch(id, listener) {
      watchers.set(id, listener);
      return () => { watchers.delete(id); };
    },
    close() {
      closed = true;
    },
  };
}
