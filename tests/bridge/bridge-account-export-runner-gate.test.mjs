/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-account-export-runner-gate.test.mjs         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * OSIONOS_ACCOUNT_EXPORT_RUNNER gates the export worker: on unless it is exactly `0`, so
 * prod (which sets nothing) keeps running jobs and a second bridge (beta) can opt out.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createAccountExportRoutes } from '../../scripts/bridge-account-export.mjs';

function routes(t, env, extra = {}) {
	const handler = createAccountExportRoutes({ config: {}, pg: {}, kv: null, verifySession: () => null, env, fetchImpl: fetch, ...extra });
	t.after(() => handler.runner.stop());
	return handler;
}

describe('account export runner gate', () => {
	it('starts the worker when the flag is unset (prod default)', (t) => {
		assert.equal(routes(t, {}).runner.running, true);
	});

	it('starts the worker when the flag is 1', (t) => {
		assert.equal(routes(t, { OSIONOS_ACCOUNT_EXPORT_RUNNER: '1' }).runner.running, true);
	});

	it('never starts the worker when the flag is 0', (t) => {
		assert.equal(routes(t, { OSIONOS_ACCOUNT_EXPORT_RUNNER: '0' }).runner.running, false);
	});

	it('stays off when the host passes runner: false, whatever the flag', (t) => {
		assert.equal(routes(t, { OSIONOS_ACCOUNT_EXPORT_RUNNER: '1' }, { runner: false }).runner.running, false);
	});
});
