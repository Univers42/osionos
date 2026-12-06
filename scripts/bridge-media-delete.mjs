/**
 * DELETE /api/media/:key (track H follow-up to HC4-HC6): removes one of the caller's own uploads
 * from storage and from the media index.
 *
 * The owner is the session's, never a parameter: another user's key is simply not under the
 * caller's prefix and answers 404, the same as a key that never existed. A key that is a page's
 * cover answers 409, because deleting it would leave that page with a broken banner.
 *
 * Caveat: only the cover column is checked. An image placed in a page's content is not, so
 * removing it leaves a broken image there. The check also reads pages as they are stored now,
 * so a cover set a moment ago whose save has not landed can still be deleted.
 */

import { httpError, rest, sendJson } from './bridge-social-core.mjs';
import { storageDelete, storageList } from './bridge-storage-core.mjs';
import { takeToken } from './bridge-ratelimit.mjs';

export const DELETE_RATE = { capacity: 10, refillPerSec: 0.5 };

/** True when any page's cover names `key`. A failed read throws: unknown is not "unused". */
async function isCover(deps, key, config) {
	const rows = await rest(config, deps.fetchImpl, `osionos_pages?cover=like.*${key}*&select=id&limit=1`);
	return Array.isArray(rows) && rows.length > 0;
}

export async function deleteMedia(deps, session, key, response, config) {
	await takeToken(`media-delete:${session.userId}`, DELETE_RATE);
	const owned = await storageList(session.userId, key, deps.fetchImpl, deps.env);
	if (!owned.some((object) => object?.key === key)) throw httpError('Media not found.', 404);
	if (await isCover(deps, key, config)) throw httpError('This media is a page cover. Change the cover first, then remove it.', 409);
	await storageDelete(session.userId, key, deps.fetchImpl, deps.env);
	await deps.forget(session.userId, key);
	return sendJson(response, 200, { ok: true }, config);
}
