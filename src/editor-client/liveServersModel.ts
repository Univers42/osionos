// The Run panel's reading of main's live servers (groot ADR 0122, ruling HL29 HL34): a folder's servers,
// each with its address and its request log, kept only when every field has the shape main sends; a
// refusal's why picks one fixed line. Import-free of React for its test.
import { isFsError } from "../features/ide/vfs/errors";

export type ServedRequest = { at: number; path: string; status: number };
export type LiveServer = { id: number; name: string; url: string; started: number; log: ServedRequest[] };

// The one address shape main hands out (ADR 0122 decision 3): anything else is not drawn.
const SERVED_URL = /^http:\/\/127\.0\.0\.1:\d{1,5}\/p[a-z2-7]{26}\/$/;
// The panel shows the newest requests first and no more than this many per server.
export const SHOWN_REQUESTS = 20;

const isRequest = (entry: unknown): entry is ServedRequest => {
  const row = entry as Partial<ServedRequest> | null;
  return row !== null && typeof row === "object" && typeof row.at === "number" && typeof row.path === "string" && Number.isSafeInteger(row.status);
};

const isServer = (entry: unknown): entry is LiveServer => {
  const row = entry as Partial<LiveServer> | null;
  return row !== null && typeof row === "object" && Number.isSafeInteger(row.id) && typeof row.name === "string"
    && typeof row.url === "string" && SERVED_URL.test(row.url) && typeof row.started === "number"
    && Array.isArray(row.log) && row.log.every(isRequest);
};

/** Main's list for one folder, or null when any row is not the shape main sends. */
export function readServers(answer: Record<string, unknown>): LiveServer[] | null {
  const { servers } = answer;
  return Array.isArray(servers) && servers.every(isServer) ? servers : null;
}

/** The newest requests first, at most SHOWN_REQUESTS. */
export const shownRequests = (server: LiveServer): ServedRequest[] => server.log.slice(-SHOWN_REQUESTS).reverse();

export const SERVE_STARTED = "The Live Server is running and your browser opened it. Stop it from the Run panel.";

const WHY_COPY: Record<string, string> = {
  broad: "This folder holds too much to serve: a whole disk, your home folder or a folder above it, Documents, Downloads or Desktop. Serve the project's own folder instead.",
  limit: "Four Live Servers are already running. Stop one in the Run panel, then start this one.",
  busy: "Another question from ASAP is open. Answer it, then start the server again.",
  machine: "Live Server works on folders of this computer.",
  platform: "Live Server is not available on Windows yet.",
};

const CODE_COPY: Record<string, string> = {
  Unsupported: "This build of ASAP Local has no Live Server.",
  NotFound: "This server has already stopped.",
  Io: "The browser did not start. Check that this computer has a default browser, then try again.",
};

/** The sentence for a refused serve op; the owner's own Cancel ("declined") says nothing. */
export function serveRefusalCopy(error: unknown): string | null {
  if (!isFsError(error)) return "ASAP did not answer, so nothing was done. Try again.";
  if (error.detail === "declined") return null;
  if (error.detail && WHY_COPY[error.detail]) return WHY_COPY[error.detail];
  return CODE_COPY[error.code] ?? "The Live Server could not be started or changed.";
}
