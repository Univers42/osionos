/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-egress-guard.test.mjs                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// RL6 against the shared module itself: every row, with the exact refusal code.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
	EGRESS_POLICY,
	assertPublicTarget,
	assertRedirectTarget,
	classifyAddress,
	guardedLookup,
} from '../../scripts/bridge-egress-guard.mjs';

const table = JSON.parse(readFileSync(new URL('../fixtures/egress-guard-table.json', import.meta.url), 'utf8'));
const codeOf = (run) => { try { run(); return null; } catch (error) { return error.code; } };
const lookupRefusal = (lookup, host, options) => new Promise((resolve) => lookup(host, options, (error, address) => resolve(error ? error.code : address)));

describe('egress guard: classifyAddress', () => {
	for (const row of table.addresses) {
		it(`${row.address || '(empty)'} → ${row.blocked ? 'blocked' : 'open'}`, () => {
			assert.equal(classifyAddress(row.address) !== null, row.blocked, row.why);
		});
	}
});

describe('egress guard: assertPublicTarget', () => {
	for (const row of table.urls) {
		it(`${row.policy} ${row.url} → ${row.refused ?? 'allowed'}`, () => {
			assert.equal(codeOf(() => assertPublicTarget(row.url, EGRESS_POLICY[row.policy])), row.refused, row.why);
			if (row.host) assert.equal(assertPublicTarget(row.url, EGRESS_POLICY[row.policy]).hostname, row.host);
		});
	}
	it('ports: null lifts only the port rule', () => {
		assert.equal(codeOf(() => assertPublicTarget('https://example.com:8443/', { ports: null })), null);
		assert.equal(codeOf(() => assertPublicTarget('https://127.0.0.1:8443/', { ports: null })), 'private_address');
	});
});

describe('egress guard: redirects (RL5)', () => {
	const from = new URL('https://example.com/a');
	for (const row of table.redirects) {
		it(`refuses ${row.why}`, () => {
			const code = codeOf(() => assertRedirectTarget(new URL('http://example.com/a'), row.location, EGRESS_POLICY.link));
			assert.ok(['private_address', 'port'].includes(code), `${row.location} → ${code}`);
		});
	}
	it('refuses an https → http downgrade', () => {
		assert.equal(codeOf(() => assertRedirectTarget(from, 'http://example.com/b', EGRESS_POLICY.link)), 'downgrade');
	});
	it('resolves a relative Location against the current URL', () => {
		assert.equal(assertRedirectTarget(from, '/b?c=1', EGRESS_POLICY.link).href, 'https://example.com/b?c=1');
	});
});

describe('egress guard: guardedLookup (RL4)', () => {
	for (const row of table.resolvers) {
		it(`[${row.answers.join(', ')}] → ${row.refused ? 'refused' : 'dialled'}`, async () => {
			const result = await lookupRefusal(guardedLookup(async () => row.answers), 'example.com', { all: true });
			assert.equal(typeof result === 'string', row.refused, row.why);
		});
	}
	it('classifies a literal without asking the resolver', async () => {
		let asked = false;
		const lookup = guardedLookup(async () => { asked = true; return ['93.184.216.34']; });
		assert.equal(await lookupRefusal(lookup, '127.0.0.1', {}), 'private_address');
		assert.equal(asked, false);
	});
	it('a rebinding resolver is asked once and the socket gets the checked answer', async () => {
		let calls = 0;
		const lookup = guardedLookup(async () => (++calls === 1 ? ['93.184.216.34'] : ['127.0.0.1']));
		assert.equal(await lookupRefusal(lookup, 'rebind.example', {}), '93.184.216.34');
		assert.equal(calls, 1);
	});
	it('honours the family option', async () => {
		const lookup = guardedLookup(async () => ['93.184.216.34', '2606:4700::1111']);
		assert.equal(await lookupRefusal(lookup, 'example.com', { family: 6 }), '2606:4700::1111');
	});
});
