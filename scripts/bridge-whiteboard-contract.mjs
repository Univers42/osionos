/**
 * The whiteboard's board contract, apart from where a board is kept: hydrawn's limits, the shape
 * of a scene a server accepts, and the refusals (packages/contract/src/board.ts in hydrawn).
 *
 * Two servers speak it: the bridge over grobase Mongo (bridge-whiteboard.mjs) and ASAP Local over
 * the workspace folder (groot apps/osionos-electron/native/localBoards.mjs, which bundles this
 * file). One copy, so the two cannot drift on what a board may hold. It imports only
 * bridge-safe-text.mjs and touches no I/O, which is what lets the desktop bundle it.
 *
 * Caveat: the scene check is the envelope and each element's id and isDeleted, not hydrawn's
 * full element schema; a malformed element otherwise is stored as sent and only the hydrawn
 * client that wrote it can misread it, since a board is never read by another user.
 */
import { safeText } from './bridge-safe-text.mjs';

export const SLUG = /^[a-z0-9]{8,32}$/;
// The grobase WAF parses every board body before Kong checks a key; past 2 MiB a few
// concurrent saves OOM-kill its 256 MiB container (C621, measured 2026-10-28). ASAP Local keeps
// the same cap, so a board drawn there is one the bridge would take (ruling EB19).
export const MAX_SCENE_BYTES = 2 * 1024 * 1024;
export const MAX_THUMBNAIL_BYTES = 512 * 1024;
export const MAX_ELEMENTS = 20_000;
export const MAX_ID_LENGTH = 128;
export const MAX_TITLE_LENGTH = 200;
export const MAX_BOARDS = 200;
export const MAX_OFFSET = 10_000;
export const PAGE = { fallback: 24, max: 100 };
// A board refused when a save would keep under a fifth of its entries (C612). Entries count
// tombstones, which a merge never drops, so only a wipe shrinks them, never a user's delete.
export const SHRINK = { minEntries: 20, keptRatio: 0.2 };
export const EMPTY_SCENE = '{"type":"osidraw","version":1,"elements":[]}';

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** A refusal in hydrawn's `{error:{code,message}}` envelope: the status and the code travel on the error. */
export const refusal = (status, code, message) => Object.assign(new Error(message), { status, code });

export const isPng = (bytes) => bytes.length >= PNG_MAGIC.length && PNG_MAGIC.every((byte, at) => bytes[at] === byte);

export function boundedInt(raw, { fallback, min, max }, name) {
	if (raw === null) return fallback;
	if (!/^\d{1,6}$/.test(raw)) throw refusal(400, 'bad_request', `${name} must be a whole number.`);
	return Math.min(max, Math.max(min, Number(raw)));
}

/** The list's page from `?limit=&cursor=`: the cursor is an offset. */
export function pageOf(searchParams) {
	return {
		limit: boundedInt(searchParams.get('limit'), { fallback: PAGE.fallback, min: 1, max: PAGE.max }, 'limit'),
		offset: boundedInt(searchParams.get('cursor'), { fallback: 0, min: 0, max: MAX_OFFSET }, 'cursor'),
	};
}

export function titleOf(value) {
	const title = safeText(value, MAX_TITLE_LENGTH);
	if (!title) throw refusal(400, 'bad_request', 'A board needs a title.');
	return title;
}

/** A slug the client sent with a create, or undefined when it sent none. */
export function requestedSlug(value) {
	if (value !== undefined && (typeof value !== 'string' || !SLUG.test(value))) throw refusal(400, 'bad_slug', 'That is not a board slug.');
	return value;
}

/** hydrawn's BoardSummary from a stored row. */
export function summaryOf(row) {
	return {
		slug: row.slug,
		title: row.title,
		elementCount: Number(row.element_count ?? 0),
		bounds: row.bounds ?? null,
		rev: Number(row.rev ?? 0),
		createdAt: String(row.created_at),
		updatedAt: String(row.updated_at),
		thumbnailAt: row.thumbnail_at ?? null,
	};
}

/**
 * hydrawn's sceneBounds (packages/contract/src/bounds.ts), denormalised on save as its own API
 * does, so the gallery can frame a board without reading its scene.
 * Caveat: an element whose x, y, width or height is not a finite number is left out rather than
 * refused, so a malformed element can make the extent smaller than what the engine draws.
 */
export function sceneBounds(elements) {
	let bounds = null;
	for (const { x, y, width, height, isDeleted } of elements) {
		if (isDeleted || ![x, y, width, height].every(Number.isFinite)) continue;
		const minX = width < 0 ? x + width : x;
		const minY = height < 0 ? y + height : y;
		const maxX = minX + Math.abs(width);
		const maxY = minY + Math.abs(height);
		bounds = bounds === null
			? { minX, minY, maxX, maxY }
			: { minX: Math.min(bounds.minX, minX), minY: Math.min(bounds.minY, minY), maxX: Math.max(bounds.maxX, maxX), maxY: Math.max(bounds.maxY, maxY) };
	}
	return bounds;
}

/** The scene as a reader asked for it: with the erased elements, or without. */
export function shownScene(scene, withTombstones) {
	return withTombstones ? scene : { ...scene, elements: scene.elements.filter((element) => !element.isDeleted) };
}

/** The scene of an object that claims to be one, or a refusal: the fields hydrawn's replace accepts, and nothing else (C606). */
export function sceneOf(body) {
	const elements = body?.elements;
	if (body?.type !== 'osidraw' || body.version !== 1 || !Array.isArray(elements) || elements.length > MAX_ELEMENTS) {
		throw refusal(400, 'bad_request', 'The board is not an osidraw scene this server accepts.');
	}
	for (const element of elements) {
		const id = element?.id;
		if (typeof id !== 'string' || !id || id.length > MAX_ID_LENGTH || typeof element.isDeleted !== 'boolean') {
			throw refusal(400, 'bad_request', 'Every element needs an id and isDeleted.');
		}
	}
	return { type: 'osidraw', version: 1, elements };
}

/** A replace body, as text: its scene, and its title when it sent one. */
export function parseScene(text) {
	let body;
	try {
		body = JSON.parse(text);
	} catch {
		throw refusal(400, 'bad_request', 'The board must be JSON.');
	}
	return { scene: sceneOf(body), title: body.title === undefined ? undefined : titleOf(body.title) };
}

/** What a stored scene of `scene.elements` adds to its row. */
export function sceneColumns(scene) {
	return {
		element_count: scene.elements.filter((element) => !element.isDeleted).length,
		entry_count: scene.elements.length,
		bounds: sceneBounds(scene.elements),
	};
}

/** The rev a save was made against, from its If-Match header. */
export function expectedRev(header) {
	const value = String(header ?? '').trim();
	if (!value) throw refusal(428, 'precondition_required', 'If-Match is required: send the ETag from your last GET.');
	const match = /^(?:W\/)?"?(\d{1,15})"?$/.exec(value);
	if (!match) throw refusal(400, 'bad_if_match', 'If-Match must be an ETag from a prior GET.');
	return Number(match[1]);
}

/** Refuses a save that would keep under a fifth of a board of 20 entries or more, unless it is forced. */
export function refuseShrink(storedEntries, entries, forced) {
	if (!forced && storedEntries >= SHRINK.minEntries && entries < storedEntries * SHRINK.keptRatio) {
		throw refusal(422, 'shrink_refused', 'This save would drop most of the board; it was not stored.');
	}
}

/**
 * One run at a time per key, in the order asked; a key with nothing waiting holds no memory.
 * Caveat: per process. Two servers over one store are not held apart by it.
 */
export function keyedLock() {
	const tails = new Map();
	return async function withLock(key, run) {
		const previous = tails.get(key) ?? Promise.resolve();
		const current = previous.then(run, run);
		const settled = current.then(() => {}, () => {});
		tails.set(key, settled);
		try {
			return await current;
		} finally {
			if (tails.get(key) === settled) tails.delete(key);
		}
	};
}
