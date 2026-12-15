// The shell on this computer, as the desktop app's preload exposes it (devil verdict 2026-10-31,
// desktop local terminal, amendment 2). `window.osionosDesktop.pty` exists only in the FULL edition
// on app://osionos; the web app and the other editions have none, and keep the machine launcher.
// Main picks the login shell, its argv, $HOME as cwd and the environment: the renderer cannot.
// A shell's I/O never crosses this API: after create, the preload posts that pty's own port to this
// window (`PTY_PORT_MESSAGE`, ptyPortRouter.ts), and keystrokes and output travel on it.

/** Why main refused a shell: the window holds eight already, or its cwd ticket was not one it minted. */
export type PtyRefusal = { why: string };

/** What a person reads when main refused a shell because the window already holds eight. */
export const TERMINAL_FULL_MESSAGE = "8 terminals are already open in this window. Close one to open another.";

export interface LocalPtyApi {
  /** A pty id, or null / a refusal when main started none. A ticket (groot ADR 0109) starts the
   *  shell in the folder main resolved for it; the page never sees that folder. */
  create(cols: number, rows: number, ticket?: string): Promise<string | null | PtyRefusal>;
  kill(id: string): void;
  onExit(id: string, cb: (exitCode: number) => void): () => void;
  /** The files edition's view only: main asks for a terminal in a folder, by ticket. */
  onOpen?(cb: (ticket: string) => void): void;
  /** The files edition's view only: the clipboard as main read it, "" when main refused. */
  readClipboard?(): Promise<string>;
  /** The files edition's view only: main draws the right-click menu; its answer is unread until checked. */
  popMenu?(fields: unknown): Promise<unknown>;
  /** The files edition's view only: the app's code theme, as main relayed it; unread until checked. */
  onTheme?(cb: (theme: unknown) => void): void;
}

/** `api` whose next create carries the ticket main sent, once.
 *  Caveat: the ticket goes to whichever create comes next; a "+" clicked in the same instant
 *  opens in the folder and the asked-for terminal at home. */
export function ticketedPtyApi(api: LocalPtyApi): { api: LocalPtyApi; hold(ticket: string): void } {
  let pending: string | null = null;
  const create = (cols: number, rows: number) => {
    const ticket = pending;
    pending = null;
    return ticket === null ? api.create(cols, rows) : api.create(cols, rows, ticket);
  };
  return { api: { ...api, create }, hold: (ticket) => { pending = ticket; } };
}

/** The pty host drops a write longer than this. */
export const MAX_PTY_WRITE = 65536;
const MAX_PTY_DIMENSION = 1000;

const isHighSurrogate = (code: number): boolean => code >= 0xd800 && code <= 0xdbff;

/** `data` in pieces the pty host accepts. A piece never ends on the first half of a surrogate
 *  pair: the shell would receive two broken characters instead of one emoji. */
export function chunkPtyInput(data: string): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < data.length) {
    let end = Math.min(start + MAX_PTY_WRITE, data.length);
    if (end < data.length && isHighSurrogate(data.charCodeAt(end - 1))) end -= 1;
    chunks.push(data.slice(start, end));
    start = end;
  }
  return chunks;
}

/** A terminal size the pty host accepts: an integer from 1 to 1000.
 *  Caveat: a terminal wider or taller than 1000 cells runs its shell at 1000, so full-screen
 *  programs wrap early there. */
export function ptyDimension(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_PTY_DIMENSION, Math.max(1, Math.trunc(value)));
}

const PTY_METHODS = ["create", "kill", "onExit"] as const;
// A desktop built before the direct port posts no pty port, so its terminal would never start: a
// skewed pair shows no local terminal instead (T3).
const RETIRED_METHODS = ["write", "resize", "ack", "onData"] as const;

/** The preload's pty, or null when a method of the contract is missing or a retired one remains. */
export function localPtyApi(): LocalPtyApi | null {
  const pty = (globalThis as { osionosDesktop?: { pty?: unknown } }).osionosDesktop?.pty;
  if (typeof pty !== "object" || pty === null) return null;
  const methods = pty as Record<string, unknown>;
  if (RETIRED_METHODS.some((name) => name in methods)) return null;
  return PTY_METHODS.every((name) => typeof methods[name] === "function") ? (pty as LocalPtyApi) : null;
}

export function hasLocalTerminal(): boolean {
  return localPtyApi() !== null;
}
