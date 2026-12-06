// H3 HC18: a page's background rides in the caller's own page config and is checked against the
// closed union before it is stored, so no raw URL or CSS string reaches the row.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { IDS, createPostgrestMock, harnessConfig, patch, send, sessionHeaders, teamWorld, withBridge } from './support/bridge-harness.mjs';

const config = harnessConfig();
const asB = sessionHeaders(config, IDS.userB, IDS.homeB, [IDS.team]);
const path = `/api/pages/${IDS.sharedA}/config`;
const GRADIENT = { kind: 'gradient', from: 'blue', to: 'purple', angle: 135 };

const world = () => createPostgrestMock(teamWorld({ memberRole: 'editor' }), { realWorkspaceRpc: true });

describe('PATCH /api/pages/:id/config background', () => {
	it('stores a valid background, and null clears it with merge', async () => {
		const mock = world();
		await withBridge(config, mock.fetchImpl, async (base) => {
			const set = await send(base, path, asB, patch({ config: { font: 'serif', background: GRADIENT } }));
			assert.equal(set.status, 200, set.text);
			assert.deepEqual(mock.rows('osionos_page_configurations')[0].config.background, GRADIENT);
			const cleared = await send(base, path, asB, patch({ config: { background: null }, merge: true }));
			assert.equal(cleared.status, 200, cleared.text);
			assert.equal(mock.rows('osionos_page_configurations')[0].config.background, null);
			assert.equal(mock.rows('osionos_page_configurations')[0].config.font, 'serif');
		});
	});

	it('refuses a raw URL, a CSS string or an unknown pattern with 422 and writes nothing', async () => {
		const mock = world();
		await withBridge(config, mock.fetchImpl, async (base) => {
			for (const background of ['url(https://evil.example/x.png)', { kind: 'media', mediaId: 'https://evil.example/x.png' }, { kind: 'pattern', id: 'hero-topography' }]) {
				const result = await send(base, path, asB, patch({ config: { background } }));
				assert.equal(result.status, 422, result.text);
			}
			assert.equal(mock.rows('osionos_page_configurations').length, 0);
		});
	});
});
