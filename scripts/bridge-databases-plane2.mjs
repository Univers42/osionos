/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-databases-plane2.mjs                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The control-plane client of H6 (ADR 0089, ruling RM17/RM18): the four /admin/v1 routes the
 * Kong consumer `osionos-bridge-h6` may reach (HC49), and nothing else.
 *
 *   OSIONOS_H6_KONG_KEY   the consumer key, sent as `apikey`; server env only, never in a body
 *   OSIONOS_H6_ADMIN_URL  optional; default `${OSIONOS_BAAS_URL}/admin/v1`
 *
 * The grobase tenant is the bridge's own (OSIONOS_BAAS_TENANT_ID), never a request field.
 * The DSN crosses here once, in the register body, and is sealed by the control plane
 * (D5 minimal). An upstream answer is read for its `error` code only: its text may quote
 * the DSN, so it is mapped to a fixed message and never relayed or logged.
 */

import { accountError } from './bridge-account-sudo.mjs';

export const PROBE_TIMEOUT_MS = 5000;
const CALL_TIMEOUT_MS = 8000;

/** The probe bound: a caller may shorten it (tests), never lengthen it past 5 s. */
export const probeBound = (requested) => (Number.isFinite(requested) && requested > 0 ? Math.min(requested, PROBE_TIMEOUT_MS) : PROBE_TIMEOUT_MS);

// The control-plane refusals the UI can act on; anything else is one opaque 502.
const KNOWN_REFUSALS = {
	conflict: [409, 'A database with this name is already attached.'],
	plaintext_dsn_forbidden: [403, 'This plan does not accept a connection string.'],
	engine_not_in_package: [403, 'This engine is not in the workspace plan.'],
	engine_not_allowed_external: [400, 'This engine cannot be attached from outside.'],
	mount_quota_exceeded: [403, 'The workspace has reached its database limit.'],
	redis_tls_not_supported: [400, 'Redis over TLS is not supported yet.'],
	dynamodb_static_keys_required: [400, 'DynamoDB needs static access keys.'],
	not_found: [404, 'Database not found.'],
};

async function refusalOf(response) {
	let code = '';
	try {
		const body = await response.json();
		code = typeof body?.error === 'string' ? body.error : (typeof body?.code === 'string' ? body.code : '');
	} catch {
		// An unreadable body is the same opaque refusal as an unknown code.
	}
	const known = Object.hasOwn(KNOWN_REFUSALS, code) ? KNOWN_REFUSALS[code] : null;
	if (known) return accountError(known[0], code, known[1]);
	if (response.status === 404) return accountError(404, 'not_found', KNOWN_REFUSALS.not_found[1]);
	return accountError(502, 'upstream_failed', 'The database service refused the request.');
}

export function createPlane2Client({ config, env, fetchImpl, probeTimeoutMs }) {
	const key = String(env?.OSIONOS_H6_KONG_KEY ?? '').trim();
	const tenant = String(config.baasTenantId ?? '').trim();
	const base = String(env?.OSIONOS_H6_ADMIN_URL || (config.baasUrl ? `${config.baasUrl}/admin/v1` : '')).trim().replace(/\/$/, '');
	const bound = probeBound(probeTimeoutMs);
	const headers = () => ({ Accept: 'application/json', 'Content-Type': 'application/json', apikey: key, 'X-Baas-Tenant-Id': tenant, 'X-Baas-User-Id': tenant });

	async function call(method, path, { body, timeoutMs = CALL_TIMEOUT_MS } = {}) {
		let response;
		try {
			response = await fetchImpl(`${base}${path}`, { method, headers: headers(), body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
		} catch (error) {
			if (error?.name === 'TimeoutError' || error?.name === 'AbortError') throw Object.assign(accountError(504, 'upstream_timeout', 'The database service did not answer in time.'), { timedOut: true });
			throw accountError(502, 'upstream_failed', 'The database service is unreachable.');
		}
		if (!response.ok) throw await refusalOf(response);
		return response.status === 204 ? null : response.json().catch(() => null);
	}

	return {
		configured: Boolean(key && tenant && base),
		register: ({ engine, name, dsn }) => call('POST', '/databases/external', { body: { engine, name, connection_string: dsn, isolation: 'tenant_owned', read_scoped: true } }),
		list: async () => {
			const rows = await call('GET', '/databases');
			return Array.isArray(rows) ? rows : [];
		},
		remove: (id) => call('DELETE', `/databases/${encodeURIComponent(id)}`),
		async probe(id) {
			const started = performance.now();
			try {
				const answer = await call('POST', `/databases/${encodeURIComponent(id)}/probe`, { timeoutMs: bound });
				const ms = Math.round(performance.now() - started);
				return answer?.ok === false ? { ok: false, ms, class: 'unreachable' } : { ok: true, ms };
			} catch (error) {
				const ms = Math.round(performance.now() - started);
				if (error?.timedOut) return { ok: false, ms, class: 'timeout' };
				if (error?.status === 404) throw error;
				return { ok: false, ms, class: 'refused' };
			}
		},
	};
}
