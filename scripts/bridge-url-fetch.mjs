/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-url-fetch.mjs                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  :+:       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/21 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The request half of the SSRF guard: one request that can only land on an
 * address bridge-url-guard.mjs approved.
 *
 * `fetch` cannot be told which address to connect to, so the request goes
 * through node:http/node:https with a custom `lookup` — the guarded one. The
 * socket therefore never sees an address the blocklist did not clear, and the
 * name is resolved where the connection is made (no resolve-then-connect gap).
 *
 * `guardedRequest` never follows a redirect: a 3xx is the answer, not a door
 * to the next host (`fetch`'s default `redirect: 'follow'` would walk one
 * straight into the private network). `fetchPublicHtml` sits on top of the
 * same transport and follows the hops by hand: at most three, each `Location`
 * resolved against the current URL and re-validated before it is fetched. A
 * fourth hop is a 502.
 *
 * Standard library only: node:http, node:https.
 */

import http from 'node:http';
import https from 'node:https';
import { lookup as dnsLookup } from 'node:dns/promises';
import { EGRESS_POLICY, assertPublicTarget, assertRedirectTarget } from './bridge-egress-guard.mjs';
import { assertPublicHttpUrl, createGuardedLookup, toHttpError } from './bridge-url-guard.mjs';
import { httpError } from './bridge-social-core.mjs';

/** The byte cap when the caller names none: a response is never read whole. */
const DEFAULT_MAX_BYTES = 1024 * 1024;

/** One request over node:http/node:https, with the guarded lookup, a timeout and a byte cap. */
function nodeTransport(url, { lookup, method = 'GET', headers, body, timeoutMs, maxBytes = DEFAULT_MAX_BYTES }) {
	return new Promise((resolvePromise, reject) => {
		const agent = url.protocol === 'https:' ? https : http;
		const requestHeaders = { ...headers };
		// A body of a known length: the receiver must not have to guess.
		if (body !== undefined && body !== null
			&& requestHeaders['content-length'] === undefined && requestHeaders['Content-Length'] === undefined) {
			requestHeaders['content-length'] = Buffer.byteLength(body);
		}
		const request = agent.request(url, { method, headers: requestHeaders, lookup, signal: AbortSignal.timeout(timeoutMs) }, (response) => {
			const status = response.statusCode ?? 0;
			const responseHeaders = response.headers ?? {};
			const answer = (body) => ({ status, headers: responseHeaders, ok: status >= 200 && status < 300, body, text: () => body.toString('utf8') });
			if (status >= 300 && status < 400 && responseHeaders.location) {
				response.resume();
				resolvePromise(answer(Buffer.alloc(0)));
				return;
			}
			const chunks = [];
			let size = 0;
			let settled = false;
			const finish = () => {
				if (settled) return;
				settled = true;
				resolvePromise(answer(Buffer.concat(chunks)));
			};
			response.on('data', (chunk) => {
				const room = maxBytes - size;
				if (chunk.length >= room) {
					chunks.push(chunk.subarray(0, room));
					finish();
					response.destroy();
					return;
				}
				chunks.push(chunk);
				size += chunk.length;
			});
			response.on('end', finish);
			response.on('error', (error) => {
				if (settled) return;
				settled = true;
				reject(error);
			});
		});
		request.on('error', reject);
		request.end(body ?? undefined);
	});
}

/**
 * One guarded request: the socket resolves the host through the guarded
 * lookup, so it can only connect to an address the blocklist cleared, and no
 * redirect is followed — a 3xx is the answer.
 *
 * The caller validates the URL up front (`assertPublicHttpUrl`) to get a
 * readable 422; the lookup is what stops the socket. A host that answers
 * public at the check and private at the connect is refused here, with the
 * guard's own error (status 422, `code: 'private_address'`). The target is
 * checked again here, because node:http never calls `lookup` for an IP literal.
 */
export async function guardedRequest(url, {
	method = 'GET',
	headers,
	body,
	timeoutMs,
	maxBytes = DEFAULT_MAX_BYTES,
	resolve = dnsLookup,
	transport = nodeTransport,
	policy = EGRESS_POLICY.link,
} = {}) {
	const target = assertPublicTarget(url, policy);
	const lookup = createGuardedLookup(resolve);
	return transport(target, { lookup, method, headers, body, timeoutMs, maxBytes });
}

/**
 * Fetch a public URL, following redirects by hand: at most `maxRedirects` hops,
 * each `Location` resolved against the current URL and re-validated (scheme,
 * no https→http downgrade, port, host and blocklist — and the blocklist again at connect time through the
 * guarded lookup). More hops than that → 502.
 */
export async function fetchPublicHtml(rawUrl, {
	transport = nodeTransport,
	resolve = dnsLookup,
	headers,
	timeoutMs,
	maxBytes,
	maxRedirects = 3,
} = {}) {
	// The timeout is the budget of the whole chain, not of every hop.
	const deadline = Date.now() + (timeoutMs ?? 0);
	let current = new URL(rawUrl);
	for (let hop = 0; hop <= maxRedirects; hop += 1) {
		let response;
		try {
			response = await guardedRequest(current, {
				transport,
				resolve,
				headers,
				timeoutMs: Math.max(1, deadline - Date.now()),
				maxBytes,
			});
		} catch (error) {
			throw toHttpError(error);
		}
		const location = response?.headers?.location;
		if (response?.status >= 300 && response?.status < 400 && location) {
			if (hop === maxRedirects) throw httpError('Too many redirects.', 502);
			let next;
			try {
				next = assertRedirectTarget(current, location, EGRESS_POLICY.link);
			} catch (error) {
				if (error?.code === 'invalid') throw httpError('Could not fetch the link.', 502);
				if (error?.code === 'downgrade') throw httpError('A redirect from https to http is not followed.', 422);
				throw toHttpError(error);
			}
			await assertPublicHttpUrl(next.toString(), { resolve });
			current = next;
			continue;
		}
		return response;
	}
	throw httpError('Too many redirects.', 502);
}
