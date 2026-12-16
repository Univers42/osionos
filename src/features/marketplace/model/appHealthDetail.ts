// What the desktop saw the last time it checked one address of an app (Apps OS, asap#275, ruling
// apps-os AO20): where the name resolves, what answered, how long it took. Read from main's
// message field by field, kept in memory by appHealth.ts, never stored and never sent anywhere.

export interface AppCertificate {
  readonly issuer: string;
  readonly expiresAt: number;
  readonly trusted: boolean;
}

export interface AppHealthDetail {
  readonly origin: string;
  readonly checkedAt: number | null;
  readonly addresses: readonly string[];
  /** The class word the desktop gave the addresses: "lan", "lan+public"; null when it gave none. */
  readonly network: string | null;
  readonly status: number | null;
  readonly lookupMs: number | null;
  readonly answerMs: number | null;
  /** Chromium's own code for a failure, "net::ERR_CONNECTION_REFUSED". */
  readonly error: string | null;
  readonly certificate: AppCertificate | null;
}

type DetailsByApp = Readonly<Record<string, Readonly<Record<string, AppHealthDetail>>>>;

/** What one message may carry: a name with more addresses than this shows its first ones. */
export const DETAIL_LIMITS = { addresses: 16, text: 256 } as const;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === "string" && value !== "" && value.length <= DETAIL_LIMITS.text ? value : null);
const amount = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);

function certificateOf(value: unknown): AppCertificate | null {
  if (!isRecord(value)) return null;
  const issuer = text(value.issuer);
  const expiresAt = amount(value.expiresAt);
  return issuer !== null && expiresAt !== null ? { issuer, expiresAt, trusted: value.trusted === true } : null;
}

/** The detail in one of main's health messages, or null when it names no address. */
export function readHealthDetail(change: unknown): AppHealthDetail | null {
  if (!isRecord(change)) return null;
  const origin = text(change.origin);
  if (origin === null) return null;
  const addresses = Array.isArray(change.addresses) ? change.addresses.flatMap((address) => text(address) ?? []).slice(0, DETAIL_LIMITS.addresses) : [];
  return {
    origin, addresses, checkedAt: amount(change.checkedAt), network: text(change.resolved), status: amount(change.status),
    lookupMs: amount(change.dnsMs), answerMs: amount(change.httpMs), error: text(change.error), certificate: certificateOf(change.certificate),
  };
}

/** The kept details after one message: a removed address leaves, and an app with none left leaves too. */
export function withHealthDetail(details: DetailsByApp, change: unknown): DetailsByApp {
  if (!isRecord(change) || typeof change.appId !== "string" || typeof change.endpointId !== "string") return details;
  const { appId, endpointId } = change;
  const detail = change.state === "removed" ? null : readHealthDetail(change);
  if (detail === null && change.state !== "removed") return details;
  const others = Object.fromEntries(Object.entries(details[appId] ?? {}).filter(([id]) => id !== endpointId));
  const next = detail ? { ...others, [endpointId]: detail } : others;
  const rest = Object.fromEntries(Object.entries(details).filter(([id]) => id !== appId));
  return Object.keys(next).length > 0 ? { ...rest, [appId]: next } : rest;
}

const NETWORK_LABEL: Readonly<Record<string, string>> = {
  loopback: "This computer",
  lan: "Your network",
  tailnet: "Your tailnet",
  public: "The internet",
};

/** "Your network and the internet" for "lan+public"; null for a word this page does not know. */
export function networkLabel(network: string | null): string | null {
  const words = (network ?? "").split("+").filter(Boolean);
  if (words.length === 0 || !words.every((word) => Object.hasOwn(NETWORK_LABEL, word))) return null;
  const [first, ...rest] = words.map((word) => NETWORK_LABEL[word]);
  return [first, ...rest.map((label) => label.charAt(0).toLowerCase() + label.slice(1))].join(" and ");
}

const ms = (value: number): string => (value < 1 ? "under 1 ms" : `${Math.round(value)} ms`);
const family = (address: string): string => `${address} (${address.includes(":") ? "IPv6" : "IPv4"})`;

export interface DetailLine {
  readonly label: string;
  readonly value: string;
}

/** The lines the app's info shows for one address, in reading order; a fact nobody saw has no line. */
export function healthDetailLines(detail: AppHealthDetail, format: { time: (at: number) => string; date: (at: number) => string }): DetailLine[] {
  const { origin, addresses, network, status, lookupMs, answerMs, error, certificate, checkedAt } = detail;
  const place = networkLabel(network);
  const lines: (DetailLine | null)[] = [
    { label: "Address", value: origin },
    addresses.length > 0 ? { label: "Resolves to", value: addresses.map(family).join(", ") } : null,
    place ? { label: "Where that is", value: place } : null,
    status !== null ? { label: "Answer", value: `HTTP ${status}` } : null,
    error ? { label: "Failure", value: error } : null,
    lookupMs !== null ? { label: "Name lookup", value: ms(lookupMs) } : null,
    answerMs !== null ? { label: "Time to answer", value: ms(answerMs) } : null,
    certificate ? { label: "Certificate", value: `${certificate.issuer}, until ${format.date(certificate.expiresAt)}${certificate.trusted ? "" : ", not trusted by this computer"}` } : null,
    checkedAt !== null ? { label: "Last check", value: format.time(checkedAt) } : null,
  ];
  return lines.filter((line): line is DetailLine => line !== null);
}
