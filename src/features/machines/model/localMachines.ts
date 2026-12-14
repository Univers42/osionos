// Machines the files edition reaches over SSH (contract h6Machines). Pure: the reader keeps only the
// fields the Explorer shows, every state and refusal reads as a line written here, never the desktop's
// own text (ruling MS25), and no answer carries a host, user or key so none is kept.
import { ApiError } from "@osionos/http-gate";

import { MAX_ROUTES } from "./addLocalMachineForm";
import { isMachineScope } from "./desktopFilesFrame";

export const MACHINE_STATES = ["ready", "connecting", "offline", "needs-key", "key-changed", "no-ssh", "no-sftp", "unsupported", "idle"] as const;
export type MachineState = (typeof MACHINE_STATES)[number];

export interface LocalMachine {
  id: string;
  label: string;
  state: MachineState;
  route: string | null;
  routes: string[];
  /** Routes that answered as another machine; the desktop skips them (ruling MS36). */
  notes: string[];
}

export interface MachineStateCopy {
  status: string;
  tone: "success" | "warning" | "danger";
  line: string | null;
  macLine: string | null;
  /** Label of the Connect button, null when the state offers none. */
  connect: string | null;
  forget: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

// An unknown state reads as connecting: the Explorer keeps polling quickly instead of showing a frame
// the desktop may refuse.
const readState = (value: unknown): MachineState =>
  MACHINE_STATES.find((state) => state === value) ?? "connecting";

const readRoutes = (value: unknown): string[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((name): name is string => typeof name === "string" && name.trim() !== ""))].slice(0, MAX_ROUTES)
    : [];

const readRoute = (value: unknown, routes: readonly string[]): string | null =>
  typeof value === "string" && routes.includes(value) ? value : null;

// Anything but the one literal is dropped: the note is a code, never text to show.
const readNotes = (value: unknown, routes: readonly string[]): string[] => {
  if (!Array.isArray(value)) return [];
  const named = value.filter(isRecord).filter((note) => note.note === "not-this-machine" && typeof note.route === "string" && routes.includes(note.route));
  return [...new Set(named.map((note) => note.route as string))].slice(0, MAX_ROUTES);
};

function readMachine(row: unknown): LocalMachine | null {
  if (!isRecord(row) || row.kind !== "ssh" || !isMachineScope(row.id)) return null;
  if (typeof row.label !== "string" || row.label.trim() === "") return null;
  const routes = readRoutes(row.routes);
  return { id: row.id, label: row.label, state: readState(row.state), route: readRoute(row.route, routes), routes, notes: readNotes(row.notes, routes) };
}

export function parseLocalMachines(body: unknown): LocalMachine[] {
  if (!isRecord(body) || !Array.isArray(body.systems)) return [];
  return body.systems.map(readMachine).filter((machine): machine is LocalMachine => machine !== null);
}

export const connectAnswer = (body: unknown, routes: readonly string[]): Pick<LocalMachine, "state" | "route"> => ({
  state: readState(isRecord(body) ? body.state : undefined),
  route: readRoute(isRecord(body) ? body.route : undefined, routes),
});

const CONNECT = "Connect";
const STATE_COPY: Record<MachineState, Omit<MachineStateCopy, "macLine">> = {
  ready: { status: "Connected", tone: "success", line: null, connect: null, forget: false },
  connecting: { status: "Connecting", tone: "warning", line: "Connecting…", connect: null, forget: false },
  // Only offline retries on its own, so only it says "now"; the states below wait for Connect.
  offline: { status: "Offline", tone: "danger", line: "Can't reach this machine on any of its routes.", connect: "Connect now", forget: false },
  "needs-key": {
    status: "Needs your key",
    tone: "warning",
    line: "This machine does not accept your SSH key yet. Add your public key (~/.ssh/id_ed25519.pub on this computer) to ~/.ssh/authorized_keys on it. Then press Connect.",
    connect: CONNECT,
    forget: false,
  },
  "key-changed": {
    status: "Identity changed",
    tone: "danger",
    line: "None of this machine's addresses answered as the machine you added. ASAP keeps checking. If you reinstalled or replaced it, forget it and add it again.",
    connect: CONNECT,
    forget: true,
  },
  "no-ssh": { status: "No ssh client", tone: "danger", line: "This computer has no ssh client.", connect: null, forget: false },
  "no-sftp": { status: "No file access", tone: "danger", line: "This machine does not offer file access over SSH. Press Connect after enabling it.", connect: CONNECT, forget: false },
  unsupported: { status: "Not supported", tone: "danger", line: "ASAP can't connect to machines from this computer's data folder.", connect: null, forget: false },
  // Listing never dials (MS49): an expanded section asks for the link itself, so idle offers no action.
  idle: { status: "Not connected", tone: "warning", line: null, connect: null, forget: false },
};

const MAC_KEY_LINE = "If your key has a passphrase, run ssh-add --apple-use-keychain first.";

export const machineStateCopy = (state: MachineState, isMac: boolean): MachineStateCopy => ({
  ...STATE_COPY[state],
  macLine: isMac && state === "needs-key" ? MAC_KEY_LINE : null,
});

// Notes show only where the machine is, or may become, the one the owner added.
const NOTE_STATES: readonly MachineState[] = ["ready", "connecting", "key-changed"];

export const machineNoteLines = (machine: LocalMachine): string[] =>
  NOTE_STATES.includes(machine.state) ? machine.notes.map((route) => `${route} answered as another machine and is skipped.`) : [];

const ROUTE_NAME_MAX = 40;
const ROUTE_RESULT_LINE = { unreachable: "no answer", timeout: "timed out" } as const;

// The 502 answer's per-route results (ApiError.details.routes): the names are the ones the owner just
// typed, shown as text; the desktop's own words are never read.
export function unreachableRoutes(error: unknown): string[] {
  const routes = error instanceof ApiError && isRecord(error.details) ? error.details.routes : undefined;
  if (!Array.isArray(routes)) return [];
  const lines: string[] = [];
  for (const route of routes) {
    if (!isRecord(route) || typeof route.name !== "string" || route.name === "" || route.name.length > ROUTE_NAME_MAX) continue;
    if (route.result !== "unreachable" && route.result !== "timeout") continue;
    lines.push(`${route.name}: ${ROUTE_RESULT_LINE[route.result]}`);
  }
  return lines.slice(0, MAX_ROUTES);
}

const UNREACHABLE_LINE = "ASAP could not reach this machine on any route.";

// The desktop's error code arrives as ApiError.message (http-gate reads body.error first). A failure
// is one string; the unreachable one carries a line per route, split on newlines when shown.
const ADD_FAILURES: Record<string, string> = {
  "403:system_declined": "You declined this machine in ASAP's box, so nothing was added.",
  "409:routes_disagree": "These routes reach different computers. Keep only the routes to this machine.",
  "409:system_exists": "This machine is already in the Explorer.",
  // One box at a time across the app (MS47): the add's own box was refused while another was open.
  "429:busy": "Answer the box ASAP is already showing, then try again.",
  "503:locked": "The keychain did not open ASAP's saved machines. Quit ASAP, open it again and choose Allow.",
  // The two 422s that are not about what was typed (MS42, MS27): the form's own line would send the person to the wrong fix.
  "422:weak_host_key": "This machine's host key is too weak for ASAP to trust (RSA under 2048 bits). Give it a newer key, then add it again.",
  "422:system_refused": "This ASAP cannot add machines on this system yet.",
};
const ADD_REFUSED = "ASAP refused these details. Check the name, user, port and addresses.";
const ADD_FAILED = "ASAP could not add this machine. Try again.";

export function addFailure(error: unknown): string {
  if (!(error instanceof ApiError)) return ADD_FAILED;
  if (error.status === 502 && error.message === "unreachable") return [UNREACHABLE_LINE, ...unreachableRoutes(error)].join("\n");
  return ADD_FAILURES[`${error.status}:${error.message}`] ?? (error.status === 422 ? ADD_REFUSED : ADD_FAILED);
}

const FORGET_FAILURES: Record<string, string> = {
  "409:system_in_use": "Databases attached from this machine still use it. Detach them in Settings, then forget it.",
  "500:machine_not_forgotten": "ASAP could not remove this machine's files, so it stays listed. Try again.",
};

export const forgetFailure = (error: unknown): string =>
  (error instanceof ApiError ? FORGET_FAILURES[`${error.status}:${error.message}`] : undefined) ?? "ASAP could not forget this machine. Try again.";

// Caveat: 5 s while a machine is in a state the desktop leaves on its own and 30 s otherwise are
// guesses, not measurements. A machine that drops between two slow polls shows as ready for up to
// 30 s (window focus refetches sooner), and a list with a machine that stays offline polls every
// 5 s for as long as it is open. The states that wait for the person (Connect) poll slowly: the
// answer to Connect patches the row at once.
const QUICK_POLL_MS = 5_000;
const SLOW_POLL_MS = 30_000;
const CHANGES_ON_ITS_OWN: readonly MachineState[] = ["connecting", "offline", "key-changed"];

export const nextPollDelay = (machines: readonly LocalMachine[]): number =>
  machines.some((machine) => CHANGES_ON_ITS_OWN.includes(machine.state)) ? QUICK_POLL_MS : SLOW_POLL_MS;
