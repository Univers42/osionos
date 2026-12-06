/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-egress-guard.mjs                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The one outbound-address guard (ruling apps-db RL1–RL4). Every server fetch the
 * bridge and osionos-ai make to a user-supplied address passes here: the link
 * preview, the webhook, the unfurl/embed route and the AI model endpoints. Three
 * copies had drifted (2026-12-06: the link preview let ::7f00:1, 2002:7f00:1::,
 * Teredo and ports 22/6379 through); one table, tests/fixtures/egress-guard-table.json,
 * now holds both runtimes to the same answers.
 *
 * Addresses: IPv4 outside the IANA special-use ranges; IPv6 only inside 2000::/3,
 * minus Teredo, 6to4 and the documentation blocks. ::ffff:0:0/96 is read as the
 * IPv4 it carries; every other embedding (::/96, NAT64) sits outside 2000::/3 and is
 * refused whole. Anything that is not a canonical address string fails closed.
 *
 * Caveat: the ranges are IANA's, not the deployment's address plan — a private
 * network numbered in global space (or a cloud VPC inside 2000::/3) is not refused.
 * Caveat: a name is judged by its suffix before DNS; an internal zone under a public
 * suffix (corp.example.com) is caught only by the address it resolves to.
 *
 * Imports node: builtins only — osionos-ai loads this file across the service boundary.
 */

import net from 'node:net';

export const PRIVATE_ADDRESS_MESSAGE = 'Host resolves to a private address.';

const BLOCKED_V4 = new net.BlockList();
for (const [base, prefix] of [
	['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], // NOSONAR S1313: SSRF deny-list, the addresses are the point
	['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], // NOSONAR S1313: SSRF deny-list, the addresses are the point
	['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4], // NOSONAR S1313: SSRF deny-list, the addresses are the point
]) BLOCKED_V4.addSubnet(base, prefix, 'ipv4');
BLOCKED_V4.addAddress('255.255.255.255', 'ipv4');

// A name refused before DNS: these never mean a public site.
const LOCAL_NAME = /(^|\.)(localhost|local|internal|home\.arpa|flycast)$/;

/** The 16 bytes of a canonical IPv6 string (net.isIPv6 already accepted it). */
function ipv6Bytes(text) {
	const dotted = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
	let body = text;
	if (dotted) {
		const [a, b, c, d] = dotted[1].split('.').map(Number);
		body = `${text.slice(0, -dotted[1].length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
	}
	const [left, right] = body.split('::');
	const head = left ? left.split(':') : [];
	const tail = right ? right.split(':') : [];
	const gap = body.includes('::') ? Array(8 - head.length - tail.length).fill('0') : [];
	const bytes = new Uint8Array(16);
	[...head, ...gap, ...tail].forEach((group, index) => {
		const value = Number.parseInt(group, 16);
		bytes[index * 2] = value >> 8;
		bytes[index * 2 + 1] = value & 0xff;
	});
	return bytes;
}

function classifyV6(bytes) {
	const [a, b, c, d] = bytes;
	if (bytes.subarray(0, 10).every((byte) => byte === 0) && bytes[10] === 0xff && bytes[11] === 0xff) {
		return BLOCKED_V4.check(bytes.subarray(12).join('.'), 'ipv4') ? 'mapped' : null;
	}
	if ((a & 0xe0) !== 0x20) return 'not-global';
	if (a === 0x20 && b === 0x01 && c === 0 && d === 0) return 'teredo';
	if (a === 0x20 && b === 0x02) return '6to4';
	if (a === 0x20 && b === 0x01 && c === 0x0d && d === 0xb8) return 'documentation';
	if (a === 0x3f && b === 0xff && (c & 0xf0) === 0) return 'documentation';
	return null;
}

/** Why `ip` must never be dialled, or null when it is a public address. */
export function classifyAddress(ip) {
	const text = String(ip ?? '').trim().toLowerCase().replace(/^\[|\]$/g, '');
	if (text.includes('%')) return 'zone';
	if (net.isIPv4(text)) return BLOCKED_V4.check(text, 'ipv4') ? 'special-v4' : null;
	if (net.isIPv6(text)) return classifyV6(ipv6Bytes(text));
	return 'invalid';
}

export function isBlockedAddress(ip) {
	return classifyAddress(ip) !== null;
}

/** The host of a URL: no brackets, no root dot, lower case. */
export function hostOf(url) {
	return url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
}

/** The refusal every caller maps: `code` names the rule, 422 the status. */
export function egressError(code, message = 'Target is not allowed.') {
	return Object.assign(new Error(message), { code, status: 422 });
}

export function privateAddressError() {
	return egressError('private_address', PRIVATE_ADDRESS_MESSAGE);
}

/** RL3 policies. Link may show an http page; Integrate and the check probe are https only. */
export const EGRESS_POLICY = Object.freeze({
	link: Object.freeze({ schemes: Object.freeze(['http:', 'https:']) }),
	integrate: Object.freeze({ schemes: Object.freeze(['https:']) }),
});

function defaultPorts(schemes) {
	return schemes.includes('http:') ? [80, 443] : [443];
}

/**
 * The target check, before any DNS: scheme, userinfo, port, local names, and a
 * literal address classified on the spot (node:http never calls `lookup` for one).
 * `ports: null` accepts any port (an osionos-ai model endpoint, D5). Returns the URL.
 * @param {string | URL} raw
 * @param {{ schemes?: readonly string[], ports?: readonly number[] | null }} [policy]
 */
export function assertPublicTarget(raw, { schemes = EGRESS_POLICY.integrate.schemes, ports } = {}) {
	let url;
	try { url = raw instanceof URL ? new URL(raw.href) : new URL(String(raw).trim()); } catch { throw egressError('invalid'); }
	if (!schemes.includes(url.protocol)) throw egressError('scheme');
	if (url.username || url.password) throw egressError('credentials');
	const allowedPorts = ports === undefined ? defaultPorts(schemes) : ports;
	const port = Number(url.port) || (url.protocol === 'https:' ? 443 : 80);
	if (allowedPorts && !allowedPorts.includes(port)) throw egressError('port');
	const host = hostOf(url);
	if (net.isIP(host)) {
		if (isBlockedAddress(host)) throw privateAddressError();
	} else if (!host.includes('.') || LOCAL_NAME.test(host)) {
		throw egressError('host');
	}
	return url;
}

/**
 * The next hop of a redirect, by hand (RL5): Location resolved against the current
 * URL, an https→http downgrade refused, and the new target checked like the first.
 */
export function assertRedirectTarget(current, location, policy = {}) {
	let next;
	try { next = new URL(String(location), current); } catch { throw egressError('invalid'); }
	if (current.protocol === 'https:' && next.protocol === 'http:') throw egressError('downgrade');
	return assertPublicTarget(next, policy);
}

function addressOf(entry) {
	return typeof entry === 'string' ? entry : entry?.address;
}

/**
 * A dns.lookup for node:http/undici: resolve once, refuse the host when ANY answer
 * is blocked (a name answering public + private is a rebinding probe, not half a
 * host), then hand the socket exactly the addresses that were checked.
 * `resolve(host, { all: true })` returns addresses as strings or `{ address, family }`.
 */
export function guardedLookup(resolve) {
	return (hostname, options, callback) => {
		const done = typeof options === 'function' ? options : callback;
		const wanted = typeof options === 'object' && options ? options : {};
		const bare = String(hostname ?? '').replace(/^\[|\]$/g, '');
		const answers = net.isIP(bare) ? Promise.resolve([bare]) : Promise.resolve().then(() => resolve(bare, { all: true }));
		answers.then((raw) => {
			const entries = (Array.isArray(raw) ? raw : [raw]).map(addressOf).filter(Boolean)
				.map((address) => ({ address, family: net.isIP(address) }));
			if (entries.length === 0) return done(egressError('unresolved', 'Host could not be resolved.'));
			if (entries.some((entry) => isBlockedAddress(entry.address))) return done(privateAddressError());
			const usable = wanted.family === 4 || wanted.family === 6 ? entries.filter((entry) => entry.family === wanted.family) : entries;
			if (usable.length === 0) return done(egressError('unresolved', 'Host could not be resolved.'));
			return wanted.all ? done(null, usable) : done(null, usable[0].address, usable[0].family);
		}, (error) => done(error));
	};
}
