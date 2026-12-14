/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-launcher-settings.test.mjs                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The `launcher` settings section (H5): per-account aliases, quicklinks and workflow
 * automations. The bridge shape-checks every patch, refuses a quicklink that is not
 * http(s) (ruling HC42) and any key it does not know, so the section holds only what
 * the launcher reads back.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { send, sessionToken, startAccountWorld, USER_A } from './support/account-world.mjs';

const PATH = '/api/account/launcher-settings';

async function world(t) {
	const built = await startAccountWorld(t, { rows: { settings: [] } });
	return { ...built, token: sessionToken(built.config, USER_A) };
}

const workflow = {
	id: 'w1', name: 'Tidy', enabled: true,
	trigger: { type: 'keyboard', combo: '', when: 'always' },
	actions: [{ type: 'run_command', commandId: 'block.duplicate' }],
};

describe('the launcher settings section', () => {
	it('stores and reads back aliases, quicklinks and automations', async (t) => {
		const { base, token } = await world(t);
		const body = {
			aliases: [{ alias: 'dup', commandId: 'block.duplicate' }],
			quicklinks: [{ id: 'q1', name: 'Docs', keyword: 'docs', template: 'https://example.org/search?q={query}' }],
			automations: [workflow],
		};
		const patched = await send(base, PATH, { method: 'PATCH', token, body });
		assert.equal(patched.status, 200);
		const read = await send(base, PATH, { token });
		assert.deepEqual(read.body, body);
	});

	it('refuses a quicklink that is not http(s)', async (t) => {
		const { base, token } = await world(t);
		const body = { quicklinks: [{ id: 'q', name: 'x', keyword: 'x', template: 'javascript:alert({query})' }] };
		const response = await send(base, PATH, { method: 'PATCH', token, body });
		assert.equal(response.status, 422);
		assert.equal(response.body.code, 'invalid_body');
	});

	it('refuses an unknown key and a malformed alias', async (t) => {
		const { base, token } = await world(t);
		assert.equal((await send(base, PATH, { method: 'PATCH', token, body: { theme: 'x' } })).status, 422);
		const bad = { aliases: [{ alias: 'two words', commandId: 'block.duplicate' }] };
		assert.equal((await send(base, PATH, { method: 'PATCH', token, body: bad })).status, 422);
	});

	it('refuses a workflow longer than 20 steps', async (t) => {
		const { base, token } = await world(t);
		const actions = Array.from({ length: 21 }, () => ({ type: 'run_command', commandId: 'block.duplicate' }));
		const response = await send(base, PATH, { method: 'PATCH', token, body: { automations: [{ ...workflow, actions }] } });
		assert.equal(response.status, 422);
	});

	it('stores a web search engine and refuses one that is not an https template with {query}', async (t) => {
		const { base, token } = await world(t);
		const engine = 'https://search.example.org/find?q={query}';
		assert.equal((await send(base, PATH, { method: 'PATCH', token, body: { searchEngine: engine } })).status, 200);
		assert.equal((await send(base, PATH, { token })).body.searchEngine, engine);
		for (const bad of ['http://search.example.org/?q={query}', 'https://search.example.org/', 'https://{query}.example.org/', 7, `https://e.org/?q={query}${'a'.repeat(2048)}`]) {
			const response = await send(base, PATH, { method: 'PATCH', token, body: { searchEngine: bad } });
			assert.equal(response.status, 422, String(bad).slice(0, 40));
		}
		assert.equal((await send(base, PATH, { token })).body.searchEngine, engine);
	});

	it('clears a key with null', async (t) => {
		const { base, token } = await world(t);
		await send(base, PATH, { method: 'PATCH', token, body: { aliases: [{ alias: 'dup', commandId: 'block.duplicate' }] } });
		const response = await send(base, PATH, { method: 'PATCH', token, body: { aliases: null } });
		assert.equal(response.status, 200);
		assert.equal(response.body.aliases, undefined);
	});
});
