/**
 * Custom marketplace apps, Link mode (groot ADR 0087 U1; ruling RL3, RL7, RL22, RL23): the one
 * address rule the Add app sheet and the bridge both apply, and the write policy the bridge
 * applies to a stored `custom:true` row. Browser-safe: no Node API, and its one import is as
 * browser-safe as it is, so the app imports this file by relative path
 * (src/features/marketplace/model/customApp.ts, appEndpoints.ts).
 *
 * A Link app is only ever opened by the user's own browser in a new tab; the server never
 * fetches it. That is why a private (RFC1918, CGNAT 100.64/10, ULA fc00::/7) address is accepted
 * and only flagged (RL7), and why http and any port are accepted (an address typed without a
 * scheme gets http on the owner's own network and https elsewhere, ruling SC1): the refusals below are the
 * addresses that can only ever mean "this machine" or nothing at all, link-local (169.254/16,
 * fe80::/10, which carries the cloud metadata endpoint 169.254.169.254, also reached through
 * IPv4-mapped, 6to4 and NAT64 forms; RL7 amendment 2026-12-08), and the names RL3 refuses before DNS.
 * With `{ allowLocal: true }` (desktop userspace only, ruling AO15) loopback and local-only names are
 * accepted and labelled with a `kind`, while link-local, multicast, 0.0.0.0 and port 0 stay refused in
 * every mode; the hosted bridge never passes the option, so its answers keep the original shape.
 *
 * Caveat: classification reads the literal host only. A public DNS name that resolves to a
 * private or loopback address passes as public (no DNS here, by design: Link never fetches).
 * Any server-side fetch of these URLs must go through the egress guard (bridge-url-guard.mjs),
 * never through this file. IPv6 ranges outside the ones named below are treated as public.
 */

import { cleanSurfaces, widgetSiteRefusal } from './bridge-app-widget-rules.mjs';

const MAX_ADDRESS_LENGTH = 2048;
const REFUSED_SUFFIXES = ['.localhost', '.internal', '.local', '.home.arpa'];
const EXPLICIT_SCHEME = /^([a-z][a-z0-9+.-]*):\/\//i;
// "mailto:x", "javascript:x" — a scheme with no authority. "host:8080" is a port, not a scheme.
const OPAQUE_SCHEME = /^[a-z][a-z0-9+.-]*:(?!\d)/i;
const UNSAFE_CHARACTER = /[\s\u0000-\u001f\u007f]/;
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/** @typedef {{ ok: true, url: string, displayHost: string, isPrivate: boolean, kind?: 'loopback' | 'private' | 'public' | 'name' }} AddressAccepted */
/** @typedef {{ ok: false, reason: string, message: string }} AddressRefused */

/** @param {string} reason @param {string} message @returns {AddressRefused} */
function refuse(reason, message) {
	return { ok: false, reason, message };
}

/** @param {number[]} octets @returns {'refused' | 'loopback' | 'private' | 'public'} */
function classifyIpv4([a, b]) {
	if (a === 0 || a >= 224 || (a === 169 && b === 254)) return 'refused';
	if (a === 127) return 'loopback';
	if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'private';
	if (a === 100 && b >= 64 && b <= 127) return 'private';
	return 'public';
}

/** @param {string} text "[::ffff:c0a8:102]" as the URL parser prints it @returns {number[]} 8 hextets */
function ipv6Hextets(text) {
	const [head, tail = ''] = text.slice(1, -1).split('::');
	const parse = (part) => (part ? part.split(':').map((h) => Number.parseInt(h, 16)) : []);
	const left = parse(head);
	const right = text.includes('::') ? parse(tail) : [];
	return [...left, ...new Array(8 - left.length - right.length).fill(0), ...right];
}

/** @param {number} high @param {number} low */
function v4FromHextets(high, low) {
	return [high >> 8, high & 255, low >> 8, low & 255];
}

// A 6to4/NAT64 prefix routes the embedded IPv4 through a relay, so a tunnelled 127/8 is a
// routing trick, never this machine: it stays refused even where plain loopback is allowed.
/** @param {number[]} octets @returns {'refused' | 'private' | 'public'} */
function classifyTunnelledIpv4(octets) {
	const kind = classifyIpv4(octets);
	return kind === 'loopback' ? 'refused' : kind;
}

/** @param {number[]} h @returns {'refused' | 'loopback' | 'private' | 'public'} */
function classifyIpv6(h) {
	const zeroPrefix = h.slice(0, 5).every((x) => x === 0);
	if (zeroPrefix && (h[5] === 0xffff || h[5] === 0)) {
		if (h[5] === 0 && h[6] === 0 && h[7] === 0) return 'refused';
		if (h[5] === 0 && h[6] === 0 && h[7] === 1) return 'loopback';
		return classifyIpv4(v4FromHextets(h[6], h[7]));
	}
	if (h[0] === 0x2002) return classifyTunnelledIpv4(v4FromHextets(h[1], h[2]));
	if (h[0] === 0x64 && h[1] === 0xff9b && h.slice(2, 6).every((x) => x === 0)) return classifyTunnelledIpv4(v4FromHextets(h[6], h[7]));
	if ((h[0] & 0xff00) === 0xff00) return 'refused';
	if ((h[0] & 0xffc0) === 0xfe80) return 'refused';
	if ((h[0] & 0xfe00) === 0xfc00) return 'private';
	return 'public';
}

/** @param {string} hostname as the URL parser normalised it @returns {'refused' | 'loopback' | 'private' | 'public' | 'name'} */
function classifyHost(hostname) {
	const v4 = IPV4.exec(hostname);
	if (v4) return classifyIpv4(v4.slice(1).map(Number));
	if (hostname.startsWith('[')) return classifyIpv6(ipv6Hextets(hostname));
	return 'name';
}

/** @param {string} hostname */
function isRefusedName(hostname) {
	const name = hostname.replace(/\.$/, '');
	if (name === 'localhost' || !name.includes('.')) return true;
	return REFUSED_SUFFIXES.some((suffix) => name.endsWith(suffix));
}

// Names a tailnet hands out: public DNS, an address only the owner's devices reach.
const TAILNET_SUFFIXES = ['.ts.net'];

/**
 * True when a host, as the URL parser normalised it, names this machine, the owner's network or
 * a tailnet: a loopback, private, CGNAT, unique-local or link-local address (also IPv4-mapped),
 * 0.0.0.0, a single-label or local-only name, a tailnet name. For a page that frames or loads
 * someone else's URL and must keep it off those (ruling apps-os AO87).
 *
 * Caveat: the literal host only, no DNS. "nas.lan", "router.home", "x.corp" and a public name
 * that resolves to a private address (nip.io) read as public here; whoever connects must judge
 * the resolved address too (the desktop's widget guard does, per request).
 * @param {string} hostname
 */
export function isPrivateHostAsWritten(hostname) {
	const host = hostname.toLowerCase();
	const kind = classifyHost(host);
	if (kind !== 'name') return kind !== 'public';
	const name = host.replace(/\.$/, '');
	return isRefusedName(name) || TAILNET_SUFFIXES.some((suffix) => name.endsWith(suffix));
}

/** The authority of the raw input ("user@host:1"), read before the parser drops an empty "@". */
function rawAuthority(withScheme) {
	return withScheme.replace(EXPLICIT_SCHEME, '').split(/[/?#\\]/, 1)[0];
}

/**
 * The scheme of an address typed without one. A device on the owner's own network or on this
 * computer (a private or loopback address, a local-only name) rarely holds a certificate a browser
 * trusts, so "192.168.1.20:8123" opens over http; a typed port 443 keeps https, and so does every
 * other host. A typed scheme is never changed, and no stored address is rewritten.
 *
 * Caveat: the host is read as typed, with no DNS. A device that serves https on another port than
 * 443 (5001, 8006, 8443) gets http here and does not answer, and a name this file does not know
 * as local-only ("nas.lan", "router.home", "x.corp") keeps https and fails on its certificate.
 * In both cases the owner types the scheme.
 * @param {URL} secure the address read as https
 * @param {string} kind
 * @param {string} text the address as typed, without a scheme
 */
function withOwnNetworkScheme(secure, kind, text) {
	const onOwnNetwork = kind === 'private' || kind === 'loopback' || (kind === 'name' && isRefusedName(secure.hostname));
	if (!onOwnNetwork) return secure;
	const plain = new URL(`http://${text}`);
	return plain.port === '443' ? secure : plain;
}

/**
 * A user-typed Link address (URL, host:port or IP) to the URL the app stores and opens, or a
 * refusal with a reason a test can assert and a message a person can read. Passing an options
 * object adds the network `kind` to an accepted answer; `{ allowLocal: true }` also accepts
 * loopback and local-only names (desktop userspace only, AO15).
 * @param {unknown} input
 * @param {{ allowLocal?: boolean }} [options]
 * @returns {AddressAccepted | AddressRefused}
 */
export function normalizeAppAddress(input, options) {
	const text = typeof input === 'string' ? input.trim() : '';
	if (!text) return refuse('empty', 'Enter an address.');
	if (text.length > MAX_ADDRESS_LENGTH) return refuse('length', 'That address is too long.');
	if (UNSAFE_CHARACTER.test(text)) return refuse('whitespace', 'An address has no spaces or control characters.');
	const scheme = EXPLICIT_SCHEME.exec(text)?.[1]?.toLowerCase();
	if (scheme ? scheme !== 'http' && scheme !== 'https' : OPAQUE_SCHEME.test(text)) {
		return refuse('scheme', 'Only http and https addresses can be opened.');
	}
	const withScheme = scheme ? text : `https://${text}`;
	const authority = rawAuthority(withScheme);
	if (authority.includes('@')) return refuse('userinfo', 'Remove the user name or password from the address.');
	if (authority.includes('%')) return refuse('zone', 'An IPv6 zone id cannot be opened from a browser tab.');
	let url;
	try {
		url = new URL(withScheme);
	} catch {
		return refuse('invalid', 'That is not a valid address.');
	}
	if (url.port === '0') return refuse('port', 'Port 0 cannot be opened.');
	const kind = classifyHost(url.hostname);
	const allowLocal = options?.allowLocal === true;
	if (kind === 'name' && isRefusedName(url.hostname) && !allowLocal) {
		return refuse('host', 'Use a full domain name; local-only names are not allowed.');
	}
	if (kind === 'refused' || (kind === 'loopback' && !allowLocal)) {
		return refuse('address', 'That address points at this device or at no device.');
	}
	if (!scheme) url = withOwnNetworkScheme(url, kind, text);
	const accepted = { ok: true, url: url.href, displayHost: url.host, isPrivate: kind === 'private' };
	return options === undefined ? accepted : { ...accepted, kind };
}

/** @typedef {{ key?: unknown, value?: unknown }} AppProperty */

/** @param {unknown} properties @param {string} key */
function propertyValue(properties, key) {
	return Array.isArray(properties) ? properties.find((p) => p && p.key === key)?.value : undefined;
}

/** A stored marketplace row is a custom app only by its own stored flag, never by a request. */
export function isCustomAppProperties(properties) {
	return propertyValue(properties, 'custom') === true;
}

/** @param {AppProperty[]} properties @param {Record<string, unknown>} values */
function withValues(properties, values) {
	const rest = properties.filter((p) => !(p && Object.hasOwn(values, String(p.key))));
	const labels = { custom: 'Custom', launchKind: 'Launch kind', launchUrl: 'Launch URL', endpoints: 'Addresses', localOnly: 'Local only', surfaces: 'Surfaces' };
	const added = Object.entries(values).map(([key, value]) => ({ key, label: labels[key] ?? key, type: key === 'launchUrl' ? 'url' : 'text', value }));
	return [...rest, ...added];
}

/**
 * The properties of a NEW custom Link app, or the refusal of its address (P3: validated on create).
 * @param {unknown} launchUrl
 * @returns {{ ok: true, properties: AppProperty[], displayHost: string } | AddressRefused}
 */
export function customAppProperties(launchUrl) {
	const address = normalizeAppAddress(launchUrl);
	if (!address.ok) return address;
	return { ok: true, displayHost: address.displayHost, properties: withValues([], { custom: true, launchKind: 'external', launchUrl: address.url }) };
}

/**
 * The one table of sizes an app's address list may take, read by this write policy and by the
 * app's reader (appEndpoints.ts), so the two can never disagree and no message repeats a number.
 * Caveat: `endpoints` bounds the routes one app is tried on (loopback, LAN, tailnet, public and a
 * few spares); an app that needs more is several apps, or a load balancer's one address.
 */
export const APP_ADDRESS_LIMITS = Object.freeze({ endpoints: 8, label: 200, healthPath: 256 });
const ENDPOINT_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** scope has no meaning before S4 (AO13); localOnly is only ever written by the device's own main (AO15). */
function stripPolicyKeys(properties, extra = []) {
	const stripped = ['scope', 'localOnly', ...extra];
	return properties.filter((p) => !(p && stripped.includes(p.key)));
}

/** One incoming endpoint entry, kept as exactly url/id/label/healthPath; any other key is dropped. */
function cleanEndpointEntry(raw, opts) {
	if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, message: 'Each address is an object with a url.' };
	const address = normalizeAppAddress(raw.url, opts);
	if (!address.ok) return { ok: false, message: address.message };
	const entry = { url: address.url };
	if (raw.id !== undefined) {
		if (typeof raw.id !== 'string' || !ENDPOINT_ID.test(raw.id)) return { ok: false, message: 'An address id is 1-64 letters, digits, - or _.' };
		entry.id = raw.id;
	}
	if (raw.label !== undefined) {
		if (typeof raw.label !== 'string') return { ok: false, message: 'An address label is text.' };
		const label = raw.label.trim();
		if (label.length > APP_ADDRESS_LIMITS.label) return { ok: false, message: `An address label is at most ${APP_ADDRESS_LIMITS.label} characters.` };
		if (label) entry.label = label;
	}
	// Stored as given: the app applies AO18's path rules at read time, not the write policy.
	if (raw.healthPath !== undefined) {
		if (typeof raw.healthPath !== 'string' || raw.healthPath.length > APP_ADDRESS_LIMITS.healthPath) return { ok: false, message: `A health path is text of at most ${APP_ADDRESS_LIMITS.healthPath} characters.` };
		entry.healthPath = raw.healthPath;
	}
	return { ok: true, entry };
}

function cleanEndpointList(raw, opts) {
	if (!Array.isArray(raw) || raw.length < 1 || raw.length > APP_ADDRESS_LIMITS.endpoints) return { ok: false, message: `An app has between 1 and ${APP_ADDRESS_LIMITS.endpoints} addresses.` };
	const entries = [];
	for (const item of raw) {
		const cleaned = cleanEndpointEntry(item, opts);
		if (!cleaned.ok) return cleaned;
		entries.push(cleaned.entry);
	}
	return { ok: true, entries };
}

/** The launchUrl and endpoints a custom write stores, keeping launchUrl === endpoints[0].url. */
function resolveAddresses(stored, incoming, opts) {
	const storedUrl = propertyValue(stored.properties, 'launchUrl');
	const rawStored = propertyValue(stored.properties, 'endpoints');
	const storedList = Array.isArray(rawStored) && rawStored.length > 0 ? rawStored : undefined;
	if (incoming.some((p) => p && p.key === 'endpoints')) {
		const cleaned = cleanEndpointList(propertyValue(incoming, 'endpoints'), opts);
		if (!cleaned.ok) return cleaned;
		return { ok: true, launchUrl: cleaned.entries[0].url, endpoints: cleaned.entries };
	}
	const requestedUrl = propertyValue(incoming, 'launchUrl') ?? storedUrl;
	let launchUrl = storedUrl;
	if (requestedUrl !== storedUrl) {
		const address = normalizeAppAddress(requestedUrl, opts);
		if (!address.ok) return { ok: false, message: address.message };
		launchUrl = address.url;
	}
	if (storedList === undefined) return { ok: true, launchUrl };
	const endpoints = launchUrl === storedUrl ? storedList : [{ ...storedList[0], url: launchUrl }, ...storedList.slice(1)];
	return { ok: true, launchUrl, endpoints };
}

/** The surfaces a custom write stores: the incoming value cleaned, else the stored one as it is. */
function resolveSurfaces(stored, incoming) {
	if (!incoming.some((p) => p && p.key === 'surfaces')) return { ok: true, value: propertyValue(stored.properties, 'surfaces') };
	const cleaned = cleanSurfaces(propertyValue(incoming, 'surfaces'));
	return cleaned.ok ? { ok: true, value: cleaned.surfaces } : cleaned;
}

/** The effective address list as ordered [url, healthPath] pairs: the stored list, else the launchUrl. */
function addressPairs(properties) {
	const raw = propertyValue(properties, 'endpoints');
	const list = Array.isArray(raw) && raw.length > 0 ? raw : [{ url: propertyValue(properties, 'launchUrl') }];
	return list.map((e) => [e?.url, e?.healthPath ?? null]);
}

/** The effective ordered address list as one string: equal strings mean "the same addresses". */
export function appAddressKey(properties) {
	return JSON.stringify(addressPairs(properties));
}

/** True when the effective ordered address list differs, healthPath included (AO16 widens RL23). */
export function appAddressChanged(storedProperties, nextProperties) {
	return appAddressKey(storedProperties) !== appAddressKey(nextProperties);
}

/**
 * The write policy for one marketplace row. `stored` is the row as read; `patch` is the
 * request's page fields (title, visibility, properties, collaborators, …). `options` is
 * `{ allowLocal: true }` on ASAP Local's main only (AO15): loopback addresses are accepted
 * and `localOnly: true` is re-imposed whatever the body said; the hosted bridge passes nothing.
 *  - A non-custom row cannot be turned custom by a request: the flag is stripped. `scope` is
 *    always stripped (AO13); `localOnly` is stripped unless allowLocal (AO15).
 *  - A custom row is never public or published (RL22). custom:true and launchKind 'external'
 *    are re-imposed; a changed launchUrl is validated and stored normalised (P3).
 *  - Invariant: when an `endpoints` list is stored, launchUrl === list[0].url. An incoming list
 *    sets launchUrl to its first url; a launchUrl-only change replaces the first stored url;
 *    with no list at all none is written (AO14 derives it from launchUrl at read time).
 *  - Any change to the effective address list, healthPath included (AO16), resets a shared row
 *    to private with no collaborators (RL23).
 *  - `surfaces` is stored cleaned; a write that leaves the key out keeps the stored value, so an
 *    editor that predates widgets cannot erase one. With `ownHosts` (the hosts this deployment
 *    is served from), a row that would hold both a widget and an address on our own site is
 *    refused (AO58, RL10), whichever of the two the write brings.
 * @param {{ properties?: unknown, visibility?: unknown }} stored
 * @param {Record<string, unknown>} patch
 * @param {{ allowLocal?: boolean, ownHosts?: readonly string[] }} [options]
 * @returns {{ ok: true, patch: Record<string, unknown> } | { ok: false, status: number, message: string }}
 */
export function customAppWrite(stored, patch, options) {
	const opts = options?.allowLocal === true ? { allowLocal: true } : undefined;
	const incoming = Array.isArray(patch.properties) ? patch.properties : null;
	if (!isCustomAppProperties(stored.properties)) {
		if (!incoming) return { ok: true, patch };
		const kept = stripPolicyKeys(incoming, ['custom']);
		return { ok: true, patch: { ...patch, properties: opts ? withValues(kept, { localOnly: true }) : kept } };
	}
	if (patch.visibility === 'public' || (incoming && propertyValue(incoming, 'published') === true)) {
		return { ok: false, status: 403, message: 'Custom apps cannot be published.' };
	}
	if (!incoming) return { ok: true, patch };
	const resolved = resolveAddresses(stored, incoming, opts);
	if (!resolved.ok) return { ok: false, status: 400, message: resolved.message };
	const values = { custom: true, launchKind: 'external', launchUrl: resolved.launchUrl };
	if (resolved.endpoints !== undefined) values.endpoints = resolved.endpoints;
	if (opts) values.localOnly = true;
	const surfaces = resolveSurfaces(stored, incoming);
	if (!surfaces.ok) return { ok: false, status: 400, message: surfaces.message };
	if (surfaces.value !== undefined) values.surfaces = surfaces.value;
	const next = { ...patch, properties: withValues(stripPolicyKeys(incoming), values) };
	const refusal = widgetSiteRefusal(surfaces.value, addressPairs(next.properties).map(([url]) => url), options?.ownHosts ?? []);
	if (refusal) return { ok: false, status: 400, message: refusal };
	if (stored.visibility !== 'private' && appAddressChanged(stored.properties, next.properties)) {
		next.visibility = 'private';
		next.collaborators = [];
	}
	return { ok: true, patch: next };
}
