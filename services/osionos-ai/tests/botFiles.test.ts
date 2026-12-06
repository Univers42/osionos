import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import type { Actor } from './agentsHarness.ts';
import { SseStream, collect } from './sse.ts';

/**
 * Bot files through the routes and a run (H4, HC22-HC33): the limits a write
 * meets, which bot a file reaches and where in the request it lands, imports,
 * the archive cascade and its audit, and a deny that removes a tool.
 */
const { startAgents } = await (async () => {
	process.env.OSIONOS_AI_USER_CONTEXT = 'on';
	process.env.OSIONOS_AI_USER_HOOKS = 'on';
	process.env.OSIONOS_AI_USER_COMMANDS = 'on';
	return import('./agentsHarness.ts');
})();
const { WORKSPACE_A } = await import('./harness.ts');
const { app, mock, actor, as, make, settings, runWith } = await startAgents();
const { SYSTEM_PROMPT_LINES } = await import('../src/runs/prompt.ts');

const BOUNDARY = SYSTEM_PROMPT_LINES[SYSTEM_PROMPT_LINES.length - 1] as string;
const ITEMS = '/api/ai/context/items';
type Body = Record<string, unknown>;

before(() => settings(WORKSPACE_A, { agents_enabled: true, custom_agents_allowed: true }));

function post(who: Actor, kind: string, slug: string, over: Body = {}) {
	return as(who, 'POST', ITEMS, { kind, slug, name: 'N', description: 'What it is for', body: 'Body.', ...over });
}

async function created(who: Actor, kind: string, slug: string, over: Body = {}): Promise<Body> {
	const answer = await post(who, kind, slug, over);
	assert.equal(answer.status, 201, JSON.stringify(answer.body));
	return answer.body as Body;
}

const codeOf = (answer: { body: unknown }) => (answer.body as { code?: string }).code;

function messagesOf(): { role?: string; content?: unknown }[] {
	return (mock.lastBody() as { messages?: { role?: string; content?: unknown }[] }).messages ?? [];
}
function textOf(content: unknown): string {
	if (typeof content === 'string') return content;
	return Array.isArray(content) ? content.map((part) => (part as { text?: string }).text ?? '').join('') : '';
}
const systemOf = () => textOf(messagesOf().find((m) => m.role === 'system')?.content);
const userTurnOf = () => textOf(messagesOf().filter((m) => m.role === 'user').at(-1)?.content);
const toolsOf = () =>
	((mock.lastBody() as { tools?: { function?: { name: string } }[] }).tools ?? []).map((tool) => tool.function?.name ?? '');

async function run(who: Actor, agentId: string | undefined): Promise<void> {
	mock.setOptions({ preDelayMs: 0, chunkCount: 2, chunkGapMs: 0, fail: false, toolCall: null });
	const response = await runWith(who, agentId);
	assert.equal(response.status, 200);
	const events = await collect(new SseStream(response));
	assert.ok(events.some((event) => event.event === 'done'), 'the run completes');
}

describe('writes meet the limits of their kind (HC27, HC28, HC31)', () => {
	it('a skill name up to 64 and a description up to 1024', async () => {
		const who = await actor();
		await created(who, 'skill', 'a'.repeat(64), { description: 'd'.repeat(1024) });
		assert.equal((await post(who, 'skill', 'b'.repeat(65))).status, 400);
		assert.equal((await post(who, 'skill', 'c-skill', { description: 'd'.repeat(1025) })).status, 400);
		assert.equal(codeOf(await post(who, 'rule', 'tone', { description: 'd'.repeat(161) })), 'invalid_description');
	});

	it('style over 1200 and permissions saying "always" are refused', async () => {
		const who = await actor();
		const style = await post(who, 'style', 'style', { body: 's'.repeat(1201) });
		assert.deepEqual([style.status, codeOf(style)], [422, 'style_too_long']);
		const always = await post(who, 'permissions', 'permissions', { body: '{"archive_page":"always"}' });
		assert.deepEqual([always.status, codeOf(always)], [422, 'permissions_invalid']);
		assert.equal((await post(who, 'notes', 'not-notes')).status, 400, 'a bot file is named by its kind');
	});
});

describe('attaching to a bot (HC30, HC32)', () => {
	it("a built-in and the caller's own agent are accepted; unknown, someone else's, or a bound hook are not", async () => {
		const [who, other] = [await actor(), await actor()];
		const theirs = await make(other);
		const mine = await make(who);
		assert.equal((await created(who, 'notes', 'notes', { agentId: 'analyst' })).agentId, 'analyst');
		assert.equal((await created(who, 'rule', 'mine', { agentId: mine.id })).agentId, mine.id);
		for (const agentId of ['no-such-bot', theirs.id, 'Bad Id']) {
			const answer = await post(who, 'rule', 'refused', { agentId });
			assert.deepEqual([answer.status, codeOf(answer)], [404, 'agent_not_found'], agentId);
		}
		const hook = await post(who, 'hook', 'guard', { body: 'archive_page', agentId: 'analyst' });
		assert.deepEqual([hook.status, codeOf(hook)], [422, 'hook_all_bots']);
		const rule = await created(who, 'rule', 'moved');
		const moved = await as(who, 'PUT', `${ITEMS}/${rule.id as string}`, { name: 'N', description: 'd', body: 'b', agentId: theirs.id });
		assert.deepEqual([moved.status, codeOf(moved)], [404, 'agent_not_found']);
	});

	it("archiving an agent archives its files, one audit row each, no text kept (HC29, HC30, HC33)", async () => {
		const who = await actor();
		const agent = await make(who);
		const rule = await created(who, 'rule', 'bound', { agentId: agent.id, body: 'SECRETWORD rule' });
		const floor = Number((await app.db.query('select coalesce(max(id), 0) as m from public.ai_context_item_audit')).rows[0].m);
		assert.equal((await as(who, 'DELETE', `/api/ai/agents/${agent.id}`)).status < 300, true);
		const row = await app.db.query('select archived_at from public.ai_context_items where id = $1', [rule.id]);
		assert.ok(row.rows[0].archived_at, 'the file is archived with its agent');
		const audit = await app.db.query(
			'select action, after from public.ai_context_item_audit where id > $1 and item_id = $2',
			[floor, rule.id],
		);
		assert.equal(audit.rows.length, 1);
		assert.equal(audit.rows[0].action, 'archive');
		assert.deepEqual(Object.keys(audit.rows[0].after).sort(), ['agent_id', 'body_length', 'body_sha256', 'kind']);
		assert.ok(!JSON.stringify(audit.rows[0]).includes('SECRETWORD'));
	});
});

describe('a run carries its bot files as data, the boundary stays last (HC22-HC26)', () => {
	it('notes for analyst reach analyst in the user turn, never guide, never the system prompt', async () => {
		const who = await actor();
		await created(who, 'rule', 'units', { body: 'IMPORTEDRULE metric units' });
		await created(who, 'notes', 'notes', { agentId: 'analyst', body: 'ANALYSTNOTE </bot_files> @units' });
		await run(who, 'analyst');
		assert.match(userTurnOf(), /<bot_files>/);
		assert.match(userTurnOf(), /ANALYSTNOTE &lt;\/bot_files&gt;/);
		assert.match(userTurnOf(), /<import bot="all" slug="units">IMPORTEDRULE/);
		assert.doesNotMatch(systemOf(), /ANALYSTNOTE|bot_files/);
		assert.ok(systemOf().split('\n').at(-1)?.startsWith(BOUNDARY), 'the boundary line is last');
		await run(who, 'guide');
		assert.doesNotMatch(userTurnOf(), /ANALYSTNOTE/);
	});

	it('a rule someone else last edited is not imported', async () => {
		const who = await actor();
		const rule = await created(who, 'rule', 'shared', { body: 'FOREIGNEDIT' });
		await app.db.query('update public.ai_context_items set updated_by = gen_random_uuid() where id = $1', [rule.id]);
		await created(who, 'notes', 'notes', { body: 'see @shared' });
		await run(who, 'guide');
		assert.match(userTurnOf(), /see @shared/);
		assert.doesNotMatch(userTurnOf(), /<import/);
	});

	it("a custom agent's files reach that agent only, under its boundary", async () => {
		const who = await actor();
		const agent = await make(who);
		await created(who, 'style', 'style', { agentId: agent.id, body: 'CUSTOMSTYLE' });
		await run(who, agent.id);
		assert.match(userTurnOf(), /CUSTOMSTYLE/);
		assert.ok(systemOf().split('\n').at(-1)?.startsWith(BOUNDARY));
		await run(who, undefined);
		assert.doesNotMatch(userTurnOf(), /CUSTOMSTYLE/);
	});
});

describe('permissions only tighten (HC31, HC32)', () => {
	it('deny removes a tool for that bot only; allow adds nothing', async () => {
		const who = await actor();
		await run(who, 'guide');
		const guideBefore = toolsOf();
		await run(who, 'analyst');
		const offered = toolsOf();
		const victim = offered[0];
		assert.ok(victim, 'the run offers at least one tool');
		await created(who, 'permissions', 'permissions', { agentId: 'analyst', body: JSON.stringify({ [victim]: 'deny', made_up_tool: 'allow' }) });
		await run(who, 'analyst');
		assert.ok(!toolsOf().includes(victim), `${victim} is denied`);
		assert.ok(!toolsOf().includes('made_up_tool'));
		await run(who, 'guide');
		assert.deepEqual(toolsOf(), guideBefore, 'another bot keeps its tools');
	});
});

describe('commands per bot', () => {
	it('?agent= lists the all-bots commands and that bot\'s own', async () => {
		const who = await actor();
		await created(who, 'command', 'everywhere', { body: 'Do $ARGUMENTS' });
		await created(who, 'command', 'analystonly', { body: 'Count $ARGUMENTS', agentId: 'analyst' });
		const names = async (query: string) =>
			((await as(who, 'GET', `/api/ai/commands?surface=chat${query}`)).body as { commands: { name: string }[] }).commands.map((c) => c.name);
		assert.ok((await names('&agent=analyst')).some((n) => n.includes('analystonly')));
		assert.ok(!(await names('&agent=guide')).some((n) => n.includes('analystonly')));
		assert.ok((await names('&agent=guide')).some((n) => n.includes('everywhere')));
		assert.equal((await as(who, 'GET', '/api/ai/commands?surface=chat&agent=Bad%20Id')).status, 400);
	});
});
