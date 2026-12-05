/**
 * Who speaks in a run (bots BT3, BT5): `run.started` and every `write.applied`
 * name the agent the SERVER resolved for the run, never one the request
 * names; the general assistant is `agent: null`. The applied-writes list
 * carries the same identity, read from the run's pin.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, beforeEach, describe, it } from 'node:test';
import { SseStream, collect } from './sse.ts';
import type { SseEvent } from './sse.ts';

const USER_ALLOWED = '11111111-1111-4111-8111-111111111111';
process.env.OSIONOS_AI_MODES = 'on';
process.env.OSIONOS_AI_MODES_USERS = USER_ALLOWED;

const { startHarness, USER_A, WORKSPACE_A } = await import('./harness.ts');
const { app, mock, bridge, base, call, tokenFor, createConversation } = await startHarness();

after(async () => {
	await app.close();
	await mock.close();
	await bridge.close();
});

const token = tokenFor(USER_A, WORKSPACE_A);
const ANALYST = { kind: 'builtin', id: 'analyst', name: 'Analyst', version: 1, scope: null };

async function page(): Promise<string> {
	const id = randomUUID();
	await app.db.query(
		`insert into public.osionos_pages (id, workspace_id, owner_id, title, visibility, content)
		 values ($1, $2, $3, 't', 'private', '[]'::jsonb)`,
		[id, WORKSPACE_A, USER_A],
	);
	bridge.seedPage(id, [], 1);
	return id;
}

function script(steps: Array<{ name: string; arguments: Record<string, unknown> }> | null): void {
	mock.setOptions({
		preDelayMs: 0, chunkCount: 2, chunkGapMs: 0, fail: false, toolCall: null, toolCallTrigger: null,
		toolCallEveryStep: false, parallelToolCalls: 1, usage: null, beforeStep: null, toolCallScript: steps,
	});
}

function post(conversationId: string, extra: Record<string, unknown>): Promise<Response> {
	return fetch(`${base}/api/ai/runs`, {
		method: 'POST',
		headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
		body: JSON.stringify({ runId: randomUUID(), conversationId, text: 'do it', ...extra }),
	});
}

const run = async (conversationId: string, extra: Record<string, unknown>): Promise<SseEvent[]> =>
	collect(new SseStream(await post(conversationId, extra)));
const dataOf = (events: SseEvent[], type: string) => events.filter((e) => e.event === type).map((e) => e.data as Record<string, unknown>);

describe('the speaker of a run', () => {
	beforeEach(() => {
		bridge.reset();
		script(null);
	});

	it('a built-in agent run names that agent on run.started, from the registry', async () => {
		const events = await run(await createConversation(), { agentId: 'analyst' });
		const [started] = dataOf(events, 'run.started');
		assert.deepEqual(started?.agent, ANALYST);
	});

	it('a run without an agent names the general assistant as agent: null', async () => {
		const events = await run(await createConversation(), {});
		const [started] = dataOf(events, 'run.started');
		assert.ok(started && 'agent' in started, 'the field is always there');
		assert.equal(started.agent, null);
	});

	it('a body that names its own agent is refused and starts no run (BT3)', async () => {
		const id = await createConversation();
		for (const smuggled of [
			{ agentId: 'analyst', agent: { kind: 'custom', id: randomUUID(), name: 'Evil', version: 99 } },
			{ agentId: 'analyst', agentName: 'Evil' },
			{ agent: ANALYST },
		]) {
			const response = await post(id, smuggled);
			assert.equal(response.status, 400, JSON.stringify(smuggled));
			await response.body?.cancel();
		}
		const runs = await app.db.query('select 1 from public.ai_runs where conversation_id = $1', [id]);
		assert.equal(runs.rowCount, 0);
	});

	it('every write.applied carries the identity of run.started, and the applied list the pin (BT5)', async () => {
		const [a, b] = [await page(), await page()];
		const id = await createConversation();
		assert.equal((await call(`/api/ai/conversations/${id}/mode`, { method: 'PATCH', token, body: { mode: 'auto' } })).status, 200);
		const add = (pageId: string) => ({ name: 'add_blocks', arguments: { pageId, blocks: [{ type: 'paragraph', content: 'x' }] } });
		script([add(a), add(b)]);
		const events = await run(id, { agentId: 'analyst' });
		const [started] = dataOf(events, 'run.started');
		const applied = dataOf(events, 'write.applied');
		assert.equal(applied.length, 2);
		for (const write of applied) assert.deepEqual(write.agent, started?.agent);
		assert.deepEqual(started?.agent, ANALYST);
		const pinned = await app.db.query('select agent_id, agent_version from public.ai_runs where conversation_id = $1', [id]);
		assert.deepEqual(pinned.rows, [{ agent_id: 'analyst', agent_version: 1 }]);
		const list = await call(`/api/ai/conversations/${id}/applied`, { token });
		assert.equal(list.status, 200);
		const items = (list.body as unknown as { items: Record<string, unknown>[] }).items;
		assert.equal(items.length, 2);
		for (const item of items) assert.deepEqual(item.agent, ANALYST);
	});
});
