/**
 * Custom marketplace apps, Link mode (groot ADR 0087 U1; ruling RL3, RL7, RL22, RL23): the one
 * address rule the Add app sheet and the bridge both apply, and the write policy the bridge
 * applies to a stored `custom:true` row. Browser-safe: no imports, no Node API, so the app
 * imports this file by relative path (src/features/marketplace/model/customAppAddress.ts).
 *
 * A Link app is only ever opened by the user's own browser in a new tab; the server never
 * fetches it. That is why a private (RFC1918, CGNAT 100.64/10, ULA fc00::/7) address is accepted
 * and only flagged (RL7), and why http and any port are accepted: the refusals below are the
 * addresses that can only ever mean "this machine" or nothing at all, link-local (169.254/16,
 * fe80::/10, which carries the cloud metadata endpoint 169.254.169.254, also reached through
 * IPv4-mapped, 6to4 and NAT64 forms; RL7 amendment 2026-12-08), and the names RL3 refuses before DNS.
 * With `{ allowLocal: true }` (desktop userspace only, ruling AO15) loopback and local-only names are
 * accepted and labelled with a `kind`, while link-local, multicast, 0.0.0.0 and port 0 stay refused in
 * every mode; the bridge never passes the option, so its answers keep the original shape.
 *
 * Caveat: classification reads the literal host only. A public DNS name that resolves to a
 * private or loopback address passes as public (no DNS here, by design: Link never fetches).
 * Any server-side fetch of these URLs must go through the egress guard (bridge-url-guard.mjs),
 * never through this file. IPv6 ranges outside the ones named below are treated as public.
 */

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

/** The authority of the raw input ("user@host:1"), read before the parser drops an empty "@". */
function rawAuthority(withScheme) {
	return withScheme.replace(EXPLICIT_SCHEME, '').split(/[/?#\\]/, 1)[0];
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
	const labels = { custom: 'Custom', launchKind: 'Launch kind', launchUrl: 'Launch URL' };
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
 * The write policy for one marketplace row. `stored` is the row as read; `patch` is the
 * request's page fields (title, visibility, properties, collaborators, …).
 *  - A non-custom row cannot be turned custom by a request: the flag is stripped.
 *  - A custom row is never public or published (RL22: publishing is disabled for custom apps).
 *  - custom:true and launchKind 'external' are re-imposed; a changed launchUrl is validated
 *    and stored normalised (P3), and a shared row whose launchUrl changed goes back to private
 *    with no collaborators (RL23).
 * @param {{ properties?: unknown, visibility?: unknown }} stored
 * @param {Record<string, unknown>} patch
 * @returns {{ ok: true, patch: Record<string, unknown> } | { ok: false, status: number, message: string }}
 */
export function customAppWrite(stored, patch) {
	const incoming = Array.isArray(patch.properties) ? patch.properties : null;
	if (!isCustomAppProperties(stored.properties)) {
		if (!incoming) return { ok: true, patch };
		return { ok: true, patch: { ...patch, properties: incoming.filter((p) => !(p && p.key === 'custom')) } };
	}
	if (patch.visibility === 'public' || (incoming && propertyValue(incoming, 'published') === true)) {
		return { ok: false, status: 403, message: 'Custom apps cannot be published.' };
	}
	if (!incoming) return { ok: true, patch };
	const storedUrl = propertyValue(stored.properties, 'launchUrl');
	const requestedUrl = propertyValue(incoming, 'launchUrl') ?? storedUrl;
	let launchUrl = storedUrl;
	if (requestedUrl !== storedUrl) {
		const address = normalizeAppAddress(requestedUrl);
		if (!address.ok) return { ok: false, status: 400, message: address.message };
		launchUrl = address.url;
	}
	const next = { ...patch, properties: withValues(incoming, { custom: true, launchKind: 'external', launchUrl }) };
	if (launchUrl !== storedUrl && stored.visibility !== 'private') {
		next.visibility = 'private';
		next.collaborators = [];
	}
	return { ok: true, patch: next };
}
