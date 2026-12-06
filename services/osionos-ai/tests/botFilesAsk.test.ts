import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

/**
 * A bot's `ask` permission (H4, HC31): a tool it names is never auto-decided,
 * the approval becomes a card, in every mode. The control case shows the same
 * row is auto-decided without it, so the card is the permission's doing.
 */
const { app, bridge, AUTO, kit, row, page, append, reasonOf } = await import('./autoDecideFixture.ts');

describe('ask turns an auto-decided approval into a card', () => {
	beforeEach(async () => {
		const keys = await app.redis.keys('ai:rl:auto*');
		if (keys.length > 0) await app.redis.del(...keys);
		bridge.reset();
	});

	it('without ask, the row is auto-decided', async () => {
		const k = await kit();
		assert.notEqual(await reasonOf(k, await row(k, 'add_blocks', append(await page()))), 'tool_not_eligible');
	});

	for (const pattern of ['add_blocks', 'add_*']) {
		it(`ask "${pattern}" makes it a tool_not_eligible card`, async () => {
			const k = await kit(AUTO, AUTO, { ask: [pattern] });
			assert.equal(await reasonOf(k, await row(k, 'add_blocks', append(await page()))), 'tool_not_eligible');
		});
	}
});
