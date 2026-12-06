/**
 * H3 HC19: the workspace as something media can be bound to, like a page. Its backgrounds
 * (workspace default, messenger, sidebar) are written by the owner or an admin and drawn for
 * every member, so the sign route treats `settings.backgrounds` as the row's content and lets
 * pageMediaOwners bind each path's owner to the workspace, exactly as for a page.
 * A caller who is neither the owner nor a member gets null: nothing foreign is signed.
 */

import { UUID_REGEX, rest } from './bridge-social-core.mjs';

const lower = (value) => String(value ?? '').toLowerCase();

export async function readMemberWorkspace(userId, workspaceId, config, fetchImpl) {
	if (typeof workspaceId !== 'string' || !UUID_REGEX.test(workspaceId)) return null;
	const id = encodeURIComponent(workspaceId);
	const [workspaces, members] = await Promise.all([
		rest(config, fetchImpl, `osionos_workspaces?id=eq.${id}&select=owner_id,settings&limit=1`),
		rest(config, fetchImpl, `osionos_workspace_members?workspace_id=eq.${id}&user_id=eq.${encodeURIComponent(userId)}&select=user_id&limit=1`),
	]);
	const workspace = Array.isArray(workspaces) ? workspaces[0] : null;
	if (!workspace) return null;
	const isMember = lower(workspace.owner_id) === lower(userId) || (Array.isArray(members) && members.length > 0);
	if (!isMember) return null;
	return { owner_id: workspace.owner_id, workspace_id: workspaceId, content: workspace.settings?.backgrounds ?? null, cover: null };
}
