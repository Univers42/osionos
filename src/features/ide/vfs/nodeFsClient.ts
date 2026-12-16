// The editor page's socket to this computer's node (devil verdict 2026-11-01 editor on disk, F7,
// F13): one `ws://<node>/api/fs`, numbered requests, chunked reads and writes, and the node's watch
// events. It runs only on the node's own page. Its errors are the VFS taxonomy, so the tree and the
// editor read them as they read any other filesystem. A remembered computer opens with its device
// secret (D1); a refusal forgets whichever secret was refused, and the next opening asks again.
import { FsError, fsError, type FsErrorCode } from "./errors";

const CLOSE_AUTH = 4401;
const WIRE_ERRORS = new Set<FsErrorCode>([
  "NotFound", "PermissionDenied", "NotADirectory", "IsADirectory", "NotEmpty", "AlreadyExists",
  "Loop", "NoSpace", "ReadOnly", "TooLarge", "Interrupted", "Unsupported", "Io",
]);
// The writes contract's closed set of reasons; anything else on the wire is dropped, so no server
// text ever reaches a screen.
const WIRE_WHYS = new Set<unknown>([
  "no-trash", "link", "git", "page", "too-large", "shared-path", "not-yours", "unsafe-rename",
  "no-atomic-replace", "name", "server-read-only", "machine", "unsafe-name", "cannot-repair",
  "not-previewable", "machine-root", "no-web-tab", "busy", "private", "os",
  // A link whose target is outside its root (groot #264).
  "link-outside",
  // Source Control (groot ADR 0109 U3).
  "not-a-repo", "git-missing", "git-failed", "timeout", "git-identity", "read-only", "git-off",
  // Run panel (groot ADR 0109 U4).
  "task-changed", "platform", "tasks-off", "terminal-full", "ticket",
  // Open in Browser (groot ADR 0117 HL14 HL15).
  "not-html", "declined",
  // Source Control's Discard (groot ruling scm-row-menus SR3 SR5).
  "git-filter", "restore-failed",
  // Live Server (groot ADR 0122 HL28 HL30).
  "broad", "limit",
  // Which end a refused drop or paste lost (groot #233).
  "drag-ended", "source-gone", "target-gone",
]);

// groot ruling R262: main narrows a setgid or sticky folder now, so it no longer answers "special".
export type MakePrivateRepair = "admin" | "root" | "other" | "still-shared" | "server";
const WIRE_REPAIRS = new Set<unknown>(["admin", "root", "other", "still-shared", "server"]);

/** The node's own word for a save over a file that changed: not an error, a choice for the person.
 *  A delete main's box was asking about answers it too, when the item changed meanwhile. */
export class DiskConflict extends FsError {
  constructor() { super("Conflict"); }
}

/** The socket's first message: one credential and the app origin it was granted under (TB3). */
export type NodeFsCredential = ({ token: string } | { secret: string } | { device: string; assertion: string }) & { appOrigin: string };

export interface NodeFsSocket {
  send(text: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
}

export type NodeFsState = "connecting" | "open" | "closed";
export type WatchMessage = { op: "changed"; names: string[] } | { op: "rescan" };

export interface NodeFsDeps {
  open(): NodeFsSocket;
  credential(): Promise<NodeFsCredential>;
  keepSecret(secret: string): void;
  dropSecret(): void;
  /** The node issued this computer a device secret for the opening's app origin. */
  keepDevice(device: string): void;
  dropDevice(): void;
  onState(state: NodeFsState): void;
  /** Waits before a reconnect; injected so tests do not sleep. */
  later?: (run: () => void) => void;
}

type Pending = { resolve(value: Record<string, unknown>): void; reject(error: unknown): void };

export interface NodeFsClient {
  request(op: string, fields: Record<string, unknown>): Promise<Record<string, unknown>>;
  onWatch(id: number, listener: (message: WatchMessage) => void): () => void;
  onRootsChanged(listener: () => void): () => void;
  /** Main's live servers changed (groot ADR 0122); absent where no server can run. */
  onServesChanged?(listener: () => void): () => void;
  close(): void;
}

/** A wire error code as the VFS taxonomy; an unknown code is Io, never trusted as-is. A `why` from
 *  the closed set becomes the error's detail; any other is dropped. */
export function wireError(code: unknown, why?: unknown, repair?: unknown): Error {
  if (code === "Conflict") return new DiskConflict();
  const error = fsError(
    WIRE_ERRORS.has(code as FsErrorCode) ? (code as FsErrorCode) : "Io",
    undefined,
    WIRE_WHYS.has(why) ? (why as string) : undefined,
  );
  if (WIRE_REPAIRS.has(repair)) return Object.assign(error, { repair: repair as MakePrivateRepair });
  return error;
}

export function createNodeFsClient(deps: NodeFsDeps): NodeFsClient {
  const later = deps.later ?? ((run) => { setTimeout(run, 2000); });
  const pending = new Map<number, Pending>();
  const watchers = new Map<number, (message: WatchMessage) => void>();
  const rootListeners = new Set<() => void>();
  let socket: NodeFsSocket | null = null;
  let opened = false;
  let closed = false;
  let nextId = 1;
  let waitingForOpen: Array<() => void> = [];

  function failAll(): void {
    for (const { reject } of pending.values()) reject(fsError("Interrupted", undefined, "the connection closed"));
    pending.clear();
    watchers.clear();
  }

  function onMessage(text: string): void {
    const message = JSON.parse(text) as Record<string, unknown>;
    if (!opened) {
      if (message.op !== "opened") return;
      opened = true;
      if (typeof message.secret === "string") deps.keepSecret(message.secret);
      if (typeof message.device === "string") deps.keepDevice(message.device);
      deps.onState("open");
      for (const run of waitingForOpen) run();
      waitingForOpen = [];
      return;
    }
    if (message.op === "rootsChanged") {
      for (const listener of rootListeners) listener();
      return;
    }
    if (message.op === "changed" || message.op === "rescan") {
      const names = Array.isArray(message.names) ? (message.names as string[]) : [];
      watchers.get(message.watch as number)?.(message.op === "changed" ? { op: "changed", names } : { op: "rescan" });
      return;
    }
    const waiter = pending.get(message.id as number);
    if (!waiter) return;
    pending.delete(message.id as number);
    if (message.ok === true) waiter.resolve(message);
    else waiter.reject(wireError(message.error, message.why, message.repair));
  }

  function connect(): void {
    deps.onState("connecting");
    const next = deps.open();
    socket = next;
    let sent: NodeFsCredential | null = null;
    next.onopen = () => {
      void deps.credential().then((credential) => {
        if (socket !== next) return;
        sent = credential;
        next.send(JSON.stringify(credential));
      });
    };
    next.onmessage = (event) => onMessage(String(event.data));
    next.onclose = (event) => {
      if (socket !== next) return;
      socket = null;
      opened = false;
      if (event.code === CLOSE_AUTH && sent && "device" in sent) deps.dropDevice();
      else if (event.code === CLOSE_AUTH) deps.dropSecret();
      failAll();
      deps.onState("closed");
      // A node restart or a laptop waking: the page stays and comes back on its own.
      if (!closed) later(connect);
    };
  }

  connect();

  return {
    request(op, fields) {
      return new Promise((resolve, reject) => {
        const send = () => {
          const id = nextId;
          nextId += 1;
          pending.set(id, { resolve, reject });
          socket?.send(JSON.stringify({ id, op, ...fields }));
        };
        if (opened) send();
        else waitingForOpen.push(send);
      });
    },
    onRootsChanged(listener) {
      rootListeners.add(listener);
      return () => { rootListeners.delete(listener); };
    },
    onWatch(id, listener) {
      watchers.set(id, listener);
      return () => { watchers.delete(id); };
    },
    close() {
      closed = true;
      socket?.close();
    },
  };
}
