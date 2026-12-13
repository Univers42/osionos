// The "Add a machine" form of the files edition: an SSH computer reached over up to six routes,
// tried in the order the owner lists them. The rules mirror the desktop's checks of the same body
// (label as desktop-mounts.js validLabel, host and user as the systems contract states them) so a
// refusal is said beside its field before the request; the desktop still checks it again. Free of
// `@/` imports so the node canvas runner loads it.

export const ROUTE_KINDS = ["Wi-Fi", "LAN", "VPN", "Tailnet", "Other"] as const;
export type RouteKind = (typeof ROUTE_KINDS)[number];
export const MAX_ROUTES = 6;
export const LABEL_MAX = 80;

/** One route as typed; `key` stays with the row while it moves, so React keeps its inputs. */
export type RouteRow = { key: number; kind: RouteKind; host: string };
export type AddMachineDraft = { label: string; user: string; port: string; routes: RouteRow[] };
export type AddMachineBody = { kind: "ssh"; label: string; user?: string; port?: number; routes: { name: string; host: string }[] };
export type FormProblems = { label?: string; user?: string; port?: string; routes?: Record<number, string> };

const HOST_NAME = /^(?!-)[A-Za-z0-9._-]{1,253}$/;
const IPV6_CHARS = /^[0-9A-Fa-f:.]+$/;
const USER = /^(?!-)[A-Za-z0-9._-]{1,32}$/;
const HIDDEN_CHARS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
const DEFAULT_PORT = 22;

export const LABEL_PROBLEM = `Give the machine a name of 1 to ${LABEL_MAX} characters.`;
export const USER_PROBLEM = "A user name is 1 to 32 letters, digits, dots, dashes or underscores, and does not start with a dash.";
export const PORT_PROBLEM = "The port is a number from 1 to 65535.";
export const HOST_PROBLEM = "Enter a host name or an IP address, without brackets.";

// The URL parser is the IPv6 grammar the platform already has; a zone (%en0) or brackets are
// refused before it because ssh reads them as part of the host.
function isIpv6(host: string): boolean {
  if (!host.includes(":") || !IPV6_CHARS.test(host)) return false;
  try {
    return new URL(`http://[${host}]/`).hostname !== "";
  } catch {
    return false;
  }
}

export function isValidHost(host: string): boolean {
  return HOST_NAME.test(host) || isIpv6(host);
}

export function isValidUser(user: string): boolean {
  return USER.test(user);
}

function portOf(text: string): number | null {
  const port = Number(text.trim());
  return text.trim() !== "" && Number.isInteger(port) && port >= 1 && port <= 65535 ? port : null;
}

export const emptyMachineDraft = (): AddMachineDraft => ({
  label: "",
  user: "",
  port: String(DEFAULT_PORT),
  routes: [{ key: 0, kind: ROUTE_KINDS[0], host: "" }],
});

/** The name each route is sent under: its kind, with a number from the second of a kind on. */
export function routeNames(rows: readonly RouteRow[]): string[] {
  const seen = new Map<RouteKind, number>();
  return rows.map(({ kind }) => {
    const count = (seen.get(kind) ?? 0) + 1;
    seen.set(kind, count);
    return count === 1 ? kind : `${kind} ${count}`;
  });
}

export function moveRouteRow(rows: RouteRow[], index: number, by: -1 | 1): RouteRow[] {
  const target = index + by;
  if (index < 0 || target < 0 || target >= rows.length) return rows;
  const next = [...rows];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** A new last row, of the first kind not listed yet. */
export function addRouteRow(rows: RouteRow[], key: number): RouteRow[] {
  if (rows.length >= MAX_ROUTES) return rows;
  const kind = ROUTE_KINDS.find((candidate) => !rows.some((row) => row.kind === candidate)) ?? "Other";
  return [...rows, { key, kind, host: "" }];
}

export function removeRouteRow(rows: RouteRow[], index: number): RouteRow[] {
  return rows.length <= 1 ? rows : rows.filter((_, at) => at !== index);
}

/** What a route row's buttons ask for; `key` is the new row's key when the action adds one. */
export type RouteAction = { kind: "move"; index: number; by: -1 | 1 } | { kind: "remove"; index: number } | { kind: "add" };

export function applyRouteAction(rows: RouteRow[], action: RouteAction, key: number): RouteRow[] {
  if (action.kind === "move") return moveRouteRow(rows, action.index, action.by);
  if (action.kind === "remove") return removeRouteRow(rows, action.index);
  return addRouteRow(rows, key);
}

export function formProblems(draft: AddMachineDraft): FormProblems {
  const problems: FormProblems = {};
  const label = draft.label.trim();
  if (!label || label.length > LABEL_MAX || HIDDEN_CHARS.test(label)) problems.label = LABEL_PROBLEM;
  if (draft.user.trim() && !isValidUser(draft.user.trim())) problems.user = USER_PROBLEM;
  if (portOf(draft.port) === null) problems.port = PORT_PROBLEM;
  const routes = Object.fromEntries(draft.routes.filter((row) => !isValidHost(row.host.trim())).map((row) => [row.key, HOST_PROBLEM]));
  if (Object.keys(routes).length > 0) problems.routes = routes;
  return problems;
}

/** The POST /api/systems body, or null while a field has a problem. */
export function addMachineBody(draft: AddMachineDraft): AddMachineBody | null {
  if (Object.keys(formProblems(draft)).length > 0) return null;
  const user = draft.user.trim();
  const port = portOf(draft.port) ?? DEFAULT_PORT;
  const names = routeNames(draft.routes);
  return {
    kind: "ssh",
    label: draft.label.trim(),
    ...(user ? { user } : {}),
    ...(port === DEFAULT_PORT ? {} : { port }),
    routes: draft.routes.map((row, index) => ({ name: names[index], host: row.host.trim() })),
  };
}
