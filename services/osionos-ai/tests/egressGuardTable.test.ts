import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

/**
 * RL6: the egress table the bridge reads too (tests/bridge/bridge-egress-callers.test.mjs).
 *
 * Two runtimes, one truth table: every address row and every resolver row
 * must hold here exactly as on the bridge. A URL row must be refused here
 * whenever the bridge refuses it — except a port row: a user-brought model
 * endpoint keeps any https port (D5), only its address is the guard's.
 */
process.env.OSIONOS_AI_KEK = Buffer.alloc(32, 7).toString('base64');
process.env.OSIONOS_AI_KEK_ID = 'k1';

const { checkEndpointUrl, guardedLookup, isBlockedAddress } = await import('../src/connections/endpointGuard.ts');

interface Table {
	addresses: { address: string; blocked: boolean; why: string }[];
	urls: { url: string; policy: 'link' | 'integrate'; refused: string | null; why: string }[];
	resolvers: { answers: string[]; refused: boolean; why: string }[];
}
const table = JSON.parse(
	readFileSync(new URL('../../../tests/fixtures/egress-guard-table.json', import.meta.url), 'utf8'),
) as Table;

function refuses(run: () => unknown): boolean {
	try {
		run();
		return false;
	} catch {
		return true;
	}
}

describe('egress table: addresses', () => {
	for (const row of table.addresses) {
		it(`${row.address || '(empty)'} → ${row.blocked ? 'blocked' : 'open'} (${row.why})`, () => {
			assert.equal(isBlockedAddress(row.address), row.blocked);
		});
	}
});

describe('egress table: endpoint URLs', () => {
	for (const row of table.urls) {
		if (row.refused === 'port') continue;
		if (row.refused === null && row.policy === 'link' && !row.url.startsWith('https:')) continue;
		it(`${row.url} → ${row.refused ?? 'allowed'} (${row.why})`, () => {
			assert.equal(refuses(() => checkEndpointUrl(row.url)), row.refused !== null);
		});
	}
});

describe('egress table: resolver answers', () => {
	for (const row of table.resolvers) {
		it(`[${row.answers.join(', ')}] → ${row.refused ? 'refused' : 'dialled'} (${row.why})`, async () => {
			const lookup = guardedLookup(async () =>
				row.answers.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })),
			);
			const refused = await new Promise<boolean>((resolve) => {
				lookup('example.com', { all: true }, (error) => resolve(Boolean(error)));
			});
			assert.equal(refused, row.refused);
		});
	}
});
