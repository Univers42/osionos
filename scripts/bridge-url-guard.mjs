/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-url-guard.mjs                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  :+:       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/21 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The link preview's and the webhook's face on the egress guard
 * (bridge-egress-guard.mjs): the same classifier, target check and socket lookup,
 * with the readable 422s these routes have always answered.
 *
 * The 2026-10-21 risk review found the old check-then-fetch let redirects through
 * unchecked and resolved the name twice (rebinding). The check lives where the
 * socket is made (`createGuardedLookup`); `assertPublicHttpUrl` still refuses a bad
 * URL up front so the caller reads a 422, not a socket error.
 */

import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { httpError } from './bridge-social-core.mjs';
import {
	EGRESS_POLICY,
	PRIVATE_ADDRESS_MESSAGE,
	assertPublicTarget,
	guardedLookup,
	hostOf,
	isBlockedAddress,
	privateAddressError,
} from './bridge-egress-guard.mjs';

export { PRIVATE_ADDRESS_MESSAGE, isBlockedAddress, privateAddressError };

const MESSAGES = {
	invalid: 'A valid http(s) URL is required.',
	credentials: 'Credentials in the URL are not allowed.',
	port: 'Port is not allowed.',
	host: 'Host is not allowed.',
	private_address: PRIVATE_ADDRESS_MESSAGE,
};

function schemeMessage(policy) {
	return policy.schemes.includes('http:') ? 'Only http(s) URLs are allowed.' : 'Only https URLs are allowed.';
}

/** The guard's refusal as the route's 422. */
export function toHttpError(error, policy = EGRESS_POLICY.link) {
	if (error?.code === 'scheme') return httpError(schemeMessage(policy), 422);
	const message = MESSAGES[error?.code];
	return message ? httpError(message, 422) : error;
}

/** dns.lookup for node:http: refuses a host when ANY answer is blocked; dials only what was checked. */
export function createGuardedLookup(resolve = dnsLookup) {
	return guardedLookup(resolve);
}

/**
 * Refuse a bad target before a server fetch (RL3), then resolve it once so a
 * private answer reads as a 422 up front. `resolve` is injectable for the tests.
 */
export async function assertPublicHttpUrl(rawUrl, { resolve = dnsLookup, policy = EGRESS_POLICY.link } = {}) {
	let parsed;
	try {
		parsed = assertPublicTarget(rawUrl, policy);
	} catch (error) {
		throw toHttpError(error, policy);
	}
	const host = hostOf(parsed);
	if (isIP(host)) return parsed;
	const entries = await Promise.resolve().then(() => resolve(host, { all: true })).catch(() => []);
	const addresses = (Array.isArray(entries) ? entries : []).map((entry) => (typeof entry === 'string' ? entry : entry?.address));
	if (addresses.length === 0) throw httpError('Host could not be resolved.', 422);
	if (addresses.some((address) => isBlockedAddress(address))) throw httpError(PRIVATE_ADDRESS_MESSAGE, 422);
	return parsed;
}
