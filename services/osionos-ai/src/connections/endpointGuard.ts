import { isIP } from 'node:net';
import { promises as dnsPromises } from 'node:dns';
import type { LookupAddress, LookupOptions } from 'node:dns';
import { Agent, fetch as undiciFetch } from 'undici';
import { config } from '../config.ts';
import { httpError } from '../http.ts';
import {
	EGRESS_POLICY,
	assertPublicTarget,
	guardedLookup as sharedGuardedLookup,
	isBlockedAddress,
} from '../../../../scripts/bridge-egress-guard.mjs';

// The one classifier of the bridge and this service (RL1): tests/fixtures/egress-guard-table.json.
export { isBlockedAddress };

/**
 * The guard of the endpoints a user brings (D5).
 *
 * A user may point the service at any OpenAI-compatible endpoint, so the URL
 * is the service's own door to the inside of a network. Two rules hold it
 * shut:
 *
 * - the URL itself: https only, no credentials in it, no fragment, and a
 *   literal IP address is checked right away;
 * - the resolution: the host is resolved once, and the connection is made to
 *   the address that was checked — never to a name that is resolved again
 *   later. That closes the window a rebinding attack needs.
 */

/** The timeout of a short call: the test of a connection, the list of its models. */
export const SHORT_CALL_TIMEOUT_MS = 8_000;

/** The refusal of the guard: the URL is not one we call. */
function endpointNotAllowed(): Error {
	return httpError(400, 'endpoint_not_allowed');
}

/** The host of a URL, without the brackets of an IPv6 literal. */
function hostOf(url: URL): string {
	const host = url.hostname.toLowerCase();
	return host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;
}

/** Whether the host is one of the development hosts of the escape hatch. */
function isDevHost(host: string): boolean {
	return config.devEndpointHosts.includes(host.toLowerCase());
}


/**
 * The development hatch lifts two rules at once: the scheme may be http, and
 * the address may be private. It never lifts them apart, so an https URL to a
 * private literal stays refused.
 */
function checkDevEndpoint(url: URL): URL {
	if (url.username || url.password) throw endpointNotAllowed();
	if (url.protocol === 'http:') return url;
	if (url.protocol !== 'https:') throw endpointNotAllowed();
	const host = hostOf(url);
	if (isIP(host) !== 0 && isBlockedAddress(host)) throw endpointNotAllowed();
	return url;
}

/**
 * The check of a base URL the user brings: the shared target check (https, no
 * credentials, no local name, a literal classified now), any port (D5), and no
 * fragment. A development host goes through the hatch instead.
 */
export function checkEndpointUrl(raw: string): URL {
	let url: URL;
	try {
		url = new URL(raw.trim());
	} catch {
		throw endpointNotAllowed();
	}
	if (url.hash) throw endpointNotAllowed();
	const host = hostOf(url);
	if (!host) throw endpointNotAllowed();
	if (isDevHost(host)) return checkDevEndpoint(url);
	try {
		return assertPublicTarget(url, { ...EGRESS_POLICY.integrate, ports: null });
	} catch {
		throw endpointNotAllowed();
	}
}

/** The resolver of the guard: the addresses of a host, all of them. */
export type Resolver = (hostname: string) => Promise<LookupAddress[]>;

/** The resolver of the machine. */
const systemResolver: Resolver = async (hostname) => dnsPromises.lookup(hostname, { all: true });

type LookupCallback = (error: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/** A development host is trusted: its private addresses are the point. */
function devLookup(resolver: Resolver, hostname: string, options: LookupOptions, callback: LookupCallback): void {
	resolver(hostname)
		.then((addresses) => {
			if (addresses.length === 0) return callback(new Error('the host has no address'), '', 4);
			if (options?.all) return callback(null, addresses);
			return callback(null, addresses[0].address, addresses[0].family);
		})
		.catch((error: Error) => callback(error, '', 4));
}

/**
 * The lookup of the guard: a dns.lookup-shaped function that refuses a host
 * whose addresses include a blocked one.
 *
 * Every address is resolved first, and one blocked address refuses the
 * whole host: a name that answers with a public address and a private one is
 * refused, not half-trusted. The checked addresses are the ones dialled.
 */
export function guardedLookup(resolver: Resolver = systemResolver, { trustDevHosts = true } = {}) {
	const shared = sharedGuardedLookup((hostname: string) => resolver(hostname));
	return (hostname: string, options: LookupOptions, callback: LookupCallback): void => {
		if (trustDevHosts && isDevHost(hostname)) return devLookup(resolver, hostname, options, callback);
		shared(hostname, options ?? {}, (error: (Error & { code?: string }) | null, address?: string | LookupAddress[], family?: number) => {
			if (error?.code === 'unresolved') return callback(new Error('the host has no address'), '', 4);
			if (error?.code === 'private_address') return callback(new Error('the address is not allowed'), '', 4);
			if (error) return callback(error, '', 4);
			return callback(null, address ?? '', family);
		});
	};
}

/** A fetch with the guard's rules: the shape of guardedFetch. */
export type GuardedFetch = (input: string | URL | Request, init?: RequestInit, timeoutMs?: number) => Promise<Response>;

/**
 * A fetch of the guard over its own agent and its own resolver.
 *
 * The connections use the one below, on the resolver of the machine. A caller
 * that must be proven against a hostile resolver (the MCP transport tests)
 * builds its own: the agent resolves through the guarded lookup, so the
 * address that is connected to is the address that was checked.
 *
 * The fetch never follows a redirect: a 3xx would carry the request to a host
 * the guard never saw. The caller gets the 3xx and makes of it what it must.
 *
 * The timeout is the caller's: 0 means no bound, which is what a stream of a
 * run needs; the short calls (the test of a connection, the list of its
 * models) pass eight seconds.
 *
 * `trustDevHosts: false` turns the development hatch off for this fetch: the
 * web fetcher reaches hosts the model names, never a host of ours (web C343).
 */
export function createGuardedFetch(resolver: Resolver = systemResolver, options: { trustDevHosts?: boolean } = {}): GuardedFetch {
	const agent = new Agent({ connect: { lookup: guardedLookup(resolver, options) } });
	return async (input, init, timeoutMs = 0) => {
		const timeout = timeoutMs > 0 ? AbortSignal.timeout(timeoutMs) : undefined;
		const signal =
			timeout && init?.signal ? AbortSignal.any([init.signal, timeout]) : (timeout ?? init?.signal);
		const options = {
			...(init ?? {}),
			...(signal ? { signal } : {}),
			dispatcher: agent,
			redirect: 'manual',
		};
		// undici's own types describe the same wire as the global ones; the cast
		// is here because the two type packages are two copies of one shape.
		const call = undiciFetch as unknown as (input: string, init: unknown) => Promise<Response>;
		const target = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
		return call(target, options);
	};
}

/** The fetch of the guard, on the resolver of the machine. */
export const guardedFetch: GuardedFetch = createGuardedFetch();

/** The fetch of a short call: the test of a connection, the list of its models. */
export async function guardedShortFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
	return guardedFetch(input, init, SHORT_CALL_TIMEOUT_MS);
}
