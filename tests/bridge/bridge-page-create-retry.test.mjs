// A page create the VM's tailscale serve answers 502 (HTTP/2 GOAWAY racing the POST body,
// 4 times in its log on 2026-12-06) is resent once by the BaaS transport. The bridge keys every
// insert by a page id, so the resend lands once whether or not the first attempt reached the
// table, and a key owned by another row answers 409 without naming it.
// Caveat: the PostgREST mock raises 23505 from the primary key; real PostgREST was not run here.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createBaasTransport } from '../../scripts/bridge-baas-transport.mjs';
import { IDS, createPostgrestMock, harnessConfig, post, send, sessionHeaders, teamWorld, withBridge } from './support/bridge-harness.mjs';
import { startBaasSocketStub } from './support/baas-socket-stub.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const isPageInsert = (url, init) => init?.method === 'POST' && new URL(url).pathname === '/rest/v1/osionos_pages';
const proxy502 = () => new Response(null, { status: 502 });

/**
 * The bridge over a socket stub whose first `failures` page inserts answer `answer(url, init)`;
 * `landed` decides whether the table saw the insert before that answer.
 */
async function createThrough({ failures = 1, landed, answer = proxy502 }, run) {
	const mock = createPostgrestMock(teamWorld({ memberRole: 'editor' }));
	const inserts = [];
	let left = failures;
	const handler = async (url, init) => {
		if (!isPageInsert(url, init)) return mock.fetchImpl(url, init);
		inserts.push(JSON.parse(init.body));
		if (left <= 0) return mock.fetchImpl(url, init);
		left -= 1;
		if (landed) await mock.fetchImpl(url, init);
		return answer(url, init);
	};
	const stub = await startBaasSocketStub(handler, { baseUrl: 'http://baas.local' });
	const config = harnessConfig({ env: { OSIONOS_BAAS_URL: stub.url } });
	const transport = createBaasTransport({ baasUrl: stub.url, warmAtStart: false, log: () => {} });
	const asB = sessionHeaders(config, IDS.userB, IDS.homeB, [IDS.team]);
	try {
		await withBridge(config, transport.fetch, (base) => run({ base, asB, mock, inserts }));
	} finally {
		transport.close();
		await stub.close();
	}
}

const pagesTitled = (mock, title) => mock.rows('osionos_pages').filter((row) => row.title === title);

describe('a page create the proxy answers 502', () => {
	for (const landed of [false, true]) {
		it(`is resent once and answers 201 with one page (first attempt ${landed ? 'reached' : 'never reached'} the table)`, async () => {
			await createThrough({ landed }, async ({ base, asB, mock, inserts }) => {
				const created = await send(base, '/api/pages', asB, post({ workspaceId: IDS.team, title: 'Retried', parentPageId: null }));
				assert.equal(created.status, 201, created.text);
				assert.equal(inserts.length, 2);
				assert.match(inserts[0].id, UUID, 'the bridge keys the insert');
				assert.equal(inserts[1].id, inserts[0].id, 'the resend carries the same key');
				const rows = pagesTitled(mock, 'Retried');
				assert.equal(rows.length, 1);
				assert.equal(created.body._id, rows[0].id);
				assert.equal(rows[0].owner_id, IDS.userB);
			});
		});
	}

	it('from markdown is resent once and answers 201 with one page', async () => {
		await createThrough({ landed: true }, async ({ base, asB, mock, inserts }) => {
			const created = await send(base, '/api/pages/from-markdown', asB, post({ workspaceId: IDS.team, title: 'Imported', markdown: '# Hello' }));
			assert.equal(created.status, 201, created.text);
			assert.equal(inserts.length, 2);
			const rows = pagesTitled(mock, 'Imported');
			assert.equal(rows.length, 1);
			assert.equal(created.body.id, rows[0].id);
		});
	});

	it("answers 409 and names nothing when the key is another user's page", async () => {
		await createThrough({ landed: false }, async ({ base, asB, mock }) => {
			const before = JSON.parse(JSON.stringify(mock.rows('osionos_pages')));
			const taken = await send(base, '/api/pages', asB, post({ workspaceId: IDS.team, title: 'Built', id: IDS.privateA }));
			assert.equal(taken.status, 409, taken.text);
			assert.deepEqual(taken.body, { error: 'id_conflict' });
			assert.ok(!taken.text.includes('A private plan'));
			assert.deepEqual(mock.rows('osionos_pages'), before);
		});
	});

	it('stays an error when the proxy keeps answering 502, and writes nothing', async () => {
		await createThrough({ failures: Infinity, landed: false }, async ({ base, asB, mock, inserts }) => {
			const created = await send(base, '/api/pages', asB, post({ workspaceId: IDS.team, title: 'Lost' }));
			assert.ok(created.status >= 500, created.text);
			assert.equal(inserts.length, 2, 'one resend, not a loop');
			assert.equal(pagesTitled(mock, 'Lost').length, 0);
		});
	});

	it('stays an error on a database refusal, which is never resent', async () => {
		const refusal = () => new Response(JSON.stringify({ code: '23503', message: 'violates foreign key constraint' }), { status: 409, headers: { 'content-type': 'application/json' } });
		await createThrough({ landed: false, answer: refusal }, async ({ base, asB, mock, inserts }) => {
			const created = await send(base, '/api/pages', asB, post({ workspaceId: IDS.team, title: 'Refused' }));
			assert.ok(created.status >= 400 && created.status !== 201 && created.status !== 200, created.text);
			assert.equal(inserts.length, 1);
			assert.equal(pagesTitled(mock, 'Refused').length, 0);
		});
	});
});
