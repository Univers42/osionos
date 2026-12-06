/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-egress-callers.test.mjs                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// RL6: the shared egress table run through every surface a bridge caller uses
// (link preview: url-guard; unfurl/embed: unfurl-net). One table, so no caller
// can drift from the classifier again.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { assertPublicHttpUrl, createGuardedLookup, isBlockedAddress as isBlockedByUrlGuard } from '../../scripts/bridge-url-guard.mjs';
import { isBlockedAddress as isBlockedByUnfurl, parseTargetUrl } from '../../scripts/bridge-unfurl-net.mjs';

const table = JSON.parse(readFileSync(new URL('../fixtures/egress-guard-table.json', import.meta.url), 'utf8'));
const publicResolver = async () => [{ address: '93.184.216.34', family: 4 }];
const linkRows = table.urls.filter((row) => row.policy === 'link');

const refusesAsync = (promise) => promise.then(() => false, () => true);
const refusesSync = (run) => { try { run(); return false; } catch { return true; } };

describe('egress table: address classification at every bridge caller', () => {
	for (const row of table.addresses) {
		it(`${row.address || '(empty)'} → ${row.blocked ? 'blocked' : 'open'} (${row.why})`, () => {
			assert.equal(isBlockedByUrlGuard(row.address), row.blocked, 'url-guard (link preview, webhook)');
			assert.equal(isBlockedByUnfurl(row.address), row.blocked, 'unfurl (embed)');
		});
	}
});

describe('egress table: link-policy URLs at every bridge caller', () => {
	for (const row of linkRows) {
		it(`${row.url} → ${row.refused ?? 'allowed'} (${row.why})`, async () => {
			const expected = row.refused !== null;
			assert.equal(await refusesAsync(assertPublicHttpUrl(row.url, { resolve: publicResolver })), expected, 'link preview');
			// parseTargetUrl checks the target; literals meet the classifier at resolveAddresses.
			const unfurlRefused = refusesSync(() => {
				const url = parseTargetUrl(row.url);
				const host = url.hostname.replace(/^\[|\]$/g, '');
				if (isBlockedByUnfurl(host) && /^[\d.]+$|:/.test(host)) throw new Error('blocked literal');
			});
			assert.equal(unfurlRefused, expected, 'unfurl');
		});
	}
});

describe('egress table: resolver answers through the socket lookup', () => {
	for (const row of table.resolvers) {
		it(`[${row.answers.join(', ')}] → ${row.refused ? 'refused' : 'dialled'} (${row.why})`, async () => {
			const lookup = createGuardedLookup(async () => row.answers.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })));
			const refused = await new Promise((resolve) => lookup('example.com', { all: true }, (error) => resolve(Boolean(error))));
			assert.equal(refused, row.refused);
		});
	}
});
