/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appEndpoints.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026-12-15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026-12-15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { APP_ADDRESS_LIMITS, normalizeAppAddress } from "../../../../scripts/bridge-custom-app-rules.mjs";

export type EndpointClass = "loopback" | "lan" | "tailnet" | "public" | "named";

export interface AppEndpoint {
  id: string;
  label: string;
  url: string;
  origin: string;
  network: EndpointClass;
  healthPath: string | null;
}

/** The network kinds normalizeAppAddress reports when called with an options object. */
type AddressKind = "loopback" | "private" | "public" | "name";

interface EndpointOptions {
  allowLocal?: boolean;
}

// A reserved invalid TLD: parsing a healthPath against it can never reach a real host.
const HEALTH_PATH_BASE = "https://healthpath.invalid";

function isTailnetHost(hostname: string): boolean {
  const v4 = /^(\d{1,3})\.(\d{1,3})\./.exec(hostname);
  if (v4) return Number(v4[1]) === 100 && Number(v4[2]) >= 64 && Number(v4[2]) <= 127;
  if (!hostname.startsWith("[")) return false;
  const [a, b, c] = hostname.slice(1, -1).split(":").map((h) => Number.parseInt(h, 16));
  return a === 0xfd7a && b === 0x115c && c === 0xa1e0;
}

export function classOfAddress(kind: AddressKind, hostname: string): EndpointClass {
  if (kind === "loopback") return "loopback";
  if (kind === "public") return "public";
  if (kind === "name") {
    // RFC 6761: localhost and anything under .localhost always resolves to loopback.
    const name = hostname.replace(/\.$/, "");
    return name === "localhost" || name.endsWith(".localhost") ? "loopback" : "named";
  }
  return isTailnetHost(hostname) ? "tailnet" : "lan";
}

/**
 * The class of one address a name resolved to, by the same rules a stored address is read with,
 * or null when no app may be reached there (link-local, multicast, unspecified) or the text is
 * not an IP address. The device's health probe compares it with the endpoint's recorded class.
 */
export function classOfResolvedAddress(address: string): EndpointClass | null {
  const checked = normalizeAppAddress(`http://${address.includes(":") ? `[${address}]` : address}/`, { allowLocal: true });
  if (!checked.ok || checked.kind === undefined || checked.kind === "name") return null;
  return classOfAddress(checked.kind, new URL(checked.url).hostname);
}

function isSingleSlashPath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("\\");
}

/** AO18: a healthPath is a path on the endpoint's own origin, never an address of its own. */
export function healthPathOf(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > APP_ADDRESS_LIMITS.healthPath) return null;
  if (!isSingleSlashPath(raw)) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (!isSingleSlashPath(decoded) || decoded.split("/").includes("..")) return null;
  return new URL(decoded, HEALTH_PATH_BASE).origin === HEALTH_PATH_BASE ? raw : null;
}

export function healthUrl(endpoint: AppEndpoint): string | null {
  if (endpoint.healthPath === null) return null;
  const joined = endpoint.origin + endpoint.healthPath;
  try {
    return new URL(joined).origin === endpoint.origin ? joined : null;
  } catch {
    return null;
  }
}

function endpointOf(url: string, kind: AddressKind, id: string, label: string, healthPath: string | null): AppEndpoint {
  const parsed = new URL(url);
  return { id, label, url, origin: parsed.origin, network: classOfAddress(kind, parsed.hostname), healthPath };
}

function readEntry(entry: unknown, index: number, options?: EndpointOptions): AppEndpoint | null {
  if (typeof entry !== "object" || entry === null) return null;
  const raw = entry as Record<string, unknown>;
  // The options object is what makes normalizeAppAddress report the kind (AO15 keeps the
  // bridge's one-argument answers in the old shape), so it is always passed here.
  const address = normalizeAppAddress(raw.url, options ?? {});
  if (!address.ok || address.kind === undefined) return null;
  const id = typeof raw.id === "string" && raw.id !== "" ? raw.id : `e${index}`;
  const label = typeof raw.label === "string" && raw.label !== "" ? raw.label : address.displayHost;
  return endpointOf(address.url, address.kind, id, label, healthPathOf(raw.healthPath));
}

function primaryEndpoints(launchUrl: string, options?: EndpointOptions): AppEndpoint[] {
  const address = normalizeAppAddress(launchUrl, options ?? {});
  if (!address.ok || address.kind === undefined) return [];
  return [endpointOf(address.url, address.kind, "primary", address.displayHost, null)];
}

/**
 * The stored `endpoints` property as the app's ordered address list (AO14): refused entries
 * drop, duplicate origins keep the first, at most APP_ADDRESS_LIMITS.endpoints survive in order. A record with no
 * surviving entry reads as one `primary` endpoint equal to its launchUrl, or none when the
 * launchUrl is refused too — a v1 record is never rewritten to be read.
 */
export function readEndpoints(rawEndpoints: unknown, launchUrl: string, options?: EndpointOptions): AppEndpoint[] {
  const entries = Array.isArray(rawEndpoints) ? rawEndpoints : [];
  const kept: AppEndpoint[] = [];
  const origins = new Set<string>();
  for (const entry of entries) {
    if (kept.length >= APP_ADDRESS_LIMITS.endpoints) break;
    const endpoint = readEntry(entry, kept.length, options);
    if (endpoint === null || origins.has(endpoint.origin)) continue;
    origins.add(endpoint.origin);
    kept.push(endpoint);
  }
  return kept.length > 0 ? kept : primaryEndpoints(launchUrl, options);
}
