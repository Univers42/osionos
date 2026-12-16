import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APPROVAL_ACTIONS, APPROVAL_STATES, approvalAccess, decidedState, visibleStates, workspaceRoleOf } from '../../scripts/bridge-app-approval-rules.mjs';

// Ruling apps-os AO50: role x state x action, written out by hand so the table is the rule and
// not a second copy of the code. Columns: list, detail, launch, approve, refuse.
const TABLE = {
	owner: { pending: [200, 200, 403, 200, 200], approved: [200, 200, 200, 200, 200], refused: [200, 200, 403, 200, 200] },
	admin: { pending: [200, 200, 403, 200, 200], approved: [200, 200, 200, 200, 200], refused: [200, 200, 403, 200, 200] },
	editor: { pending: [200, 404, 404, 403, 403], approved: [200, 200, 200, 403, 403], refused: [200, 404, 404, 403, 403] },
	viewer: { pending: [200, 404, 404, 403, 403], approved: [200, 200, 200, 403, 403], refused: [200, 404, 404, 403, 403] },
};
const OWNER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const WORKSPACE = { id: 'w', owner_id: OWNER };

test('AO50: every role, state and action has the status the ruling gives it', () => {
	assert.deepEqual(APPROVAL_ACTIONS, ['list', 'detail', 'launch', 'approve', 'refuse']);
	for (const [role, states] of Object.entries(TABLE)) {
		assert.deepEqual(Object.keys(states), APPROVAL_STATES);
		for (const [state, row] of Object.entries(states)) {
			assert.deepEqual(APPROVAL_ACTIONS.map((action) => approvalAccess(role, state, action)), row, `${role} / ${state}`);
		}
	}
});

test('AO50: someone who is not a member gets 404 for everything, a platform admin included', () => {
	// A platform admin who is not in the workspace has no role there; nothing else is ever asked.
	for (const role of [null, undefined, '', 'platform-admin', 'OWNER']) {
		for (const state of APPROVAL_STATES) {
			assert.deepEqual(APPROVAL_ACTIONS.map((action) => approvalAccess(role, state, action)), [404, 404, 404, 404, 404], `${role} / ${state}`);
		}
	}
	assert.equal(approvalAccess('owner', 'archived', 'detail'), 404);
	assert.equal(approvalAccess('owner', 'approved', 'delete'), 404);
});

test('a role comes from the workspace row and the member row, never from what the caller says', () => {
	assert.equal(workspaceRoleOf(WORKSPACE, null, OWNER), 'owner');
	assert.equal(workspaceRoleOf(WORKSPACE, null, OWNER.toUpperCase()), 'owner');
	assert.equal(workspaceRoleOf(WORKSPACE, { role: 'admin' }, OTHER), 'admin');
	assert.equal(workspaceRoleOf(WORKSPACE, { role: 'Editor' }, OTHER), 'editor');
	assert.equal(workspaceRoleOf(WORKSPACE, { role: 'viewer' }, OTHER), 'viewer');
	assert.equal(workspaceRoleOf(WORKSPACE, null, OTHER), null);
	assert.equal(workspaceRoleOf(null, { role: 'admin' }, OTHER), null);
	assert.equal(workspaceRoleOf(WORKSPACE, { role: 'admin' }, ''), null);
	// Only the workspace row names an owner; a member row that claims it, or a role nobody
	// defined, decides nothing.
	assert.equal(workspaceRoleOf(WORKSPACE, { role: 'owner' }, OTHER), 'viewer');
	assert.equal(workspaceRoleOf(WORKSPACE, { role: 'superuser' }, OTHER), 'viewer');
	assert.equal(workspaceRoleOf(WORKSPACE, {}, OTHER), 'viewer');
});

test('AO51: members are shown what is approved, deciders the whole queue, anyone else nothing', () => {
	assert.deepEqual(visibleStates('owner'), ['pending', 'approved', 'refused']);
	assert.deepEqual(visibleStates('admin'), ['pending', 'approved', 'refused']);
	assert.deepEqual(visibleStates('editor'), ['approved']);
	assert.deepEqual(visibleStates('viewer'), ['approved']);
	assert.deepEqual(visibleStates(null), []);
});

test('a decision names the state it leaves, and nothing else is a decision', () => {
	assert.equal(decidedState('approve'), 'approved');
	assert.equal(decidedState('refuse'), 'refused');
	assert.throws(() => decidedState('launch'), TypeError);
});
