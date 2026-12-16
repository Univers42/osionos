/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-app-approval-rules.mjs                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Who may do what with an app shared into a workspace (asap#281, ruling apps-os AO48-AO52). Pure
 * and shared: the bridge answers with it, the page uses it to offer only what will be accepted.
 *
 * What a scope owns only that scope owns. A person's own space needs no row here: adding an app
 * there approves it there. In a workspace an app waits as `pending` until that workspace's owner
 * or an admin decides. Membership of the platform's staff counts for nothing: someone who is not a
 * member of the workspace is answered 404 for everything, the same answer as for an app or a
 * workspace that does not exist, so no answer says which ids are real.
 */

export const APPROVAL_STATES = Object.freeze(['pending', 'approved', 'refused']);
export const APPROVAL_ACTIONS = Object.freeze(['list', 'detail', 'launch', 'approve', 'refuse']);
const DECIDERS = new Set(['owner', 'admin']);
const MEMBER_ROLES = new Set(['owner', 'admin', 'editor', 'viewer']);

/** @typedef {'owner' | 'admin' | 'editor' | 'viewer'} WorkspaceRole */
/** @typedef {'pending' | 'approved' | 'refused'} ApprovalState */

/**
 * The caller's role in a workspace, or null when they have none. A member row with a role this
 * file does not know is read as the least one, never as a decider.
 * @param {{ owner_id?: unknown } | null | undefined} workspace
 * @param {{ role?: unknown } | null | undefined} membership
 * @param {string} userId
 * @returns {WorkspaceRole | null}
 */
export function workspaceRoleOf(workspace, membership, userId) {
	if (!workspace || typeof userId !== 'string' || userId === '') return null;
	if (String(workspace.owner_id ?? '').toLowerCase() === userId.toLowerCase()) return 'owner';
	if (!membership) return null;
	const role = String(membership.role ?? '').toLowerCase();
	if (role === 'owner') return 'viewer';
	return MEMBER_ROLES.has(role) ? /** @type {WorkspaceRole} */ (role) : 'viewer';
}

/** The states a role is shown in a workspace's list: deciders see the queue, members what is approved. */
export function visibleStates(role) {
	if (!MEMBER_ROLES.has(role)) return [];
	return DECIDERS.has(role) ? [...APPROVAL_STATES] : ['approved'];
}

/**
 * The HTTP status for `action` on an app in `state`, asked by someone with `role`.
 * 200 goes ahead, 403 is a member who may not, 404 is "nothing here for you".
 * @param {WorkspaceRole | null} role
 * @param {ApprovalState} state
 * @param {string} action one of APPROVAL_ACTIONS
 * @returns {200 | 403 | 404}
 */
export function approvalAccess(role, state, action) {
	if (!MEMBER_ROLES.has(role) || !APPROVAL_STATES.includes(state) || !APPROVAL_ACTIONS.includes(action)) return 404;
	const decides = DECIDERS.has(role);
	if (action === 'approve' || action === 'refuse') return decides ? 200 : 403;
	if (action === 'list') return 200;
	if (state === 'approved') return 200;
	// An app that is not approved exists only for the people who decide; they may read it, not open it.
	if (!decides) return 404;
	return action === 'detail' ? 200 : 403;
}

/** The state a decision leaves the app in. Approving twice, or refusing an approved app, is allowed. */
export function decidedState(action) {
	if (action === 'approve') return 'approved';
	if (action === 'refuse') return 'refused';
	throw new TypeError(`not a decision: ${action}`);
}
