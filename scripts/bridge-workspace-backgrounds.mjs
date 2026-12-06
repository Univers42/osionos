// The workspace's `backgrounds` setting (H3): parse a PATCH, merge it per scope, and serve only
// what still passes the union check, so a row written before a registry change cannot reach CSS.

import { BACKGROUND_SCOPES, validateBackground } from './bridge-background-rules.mjs';

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** null clears every scope; otherwise each listed scope is a valid background or null. */
export function parseBackgroundsPatch(value) {
	if (value === null) return { ok: true, value: null };
	if (!isObject(value)) return { ok: false, error: 'backgrounds must be an object or null.' };
	for (const [scope, background] of Object.entries(value)) {
		if (!BACKGROUND_SCOPES.includes(scope)) return { ok: false, error: `${scope} is not a background scope.` };
		if (background === null) continue;
		const checked = validateBackground(background, scope);
		if (!checked.ok) return checked;
	}
	return { ok: true, value };
}

/** The stored value after the patch; undefined means the key is dropped. */
export function mergeBackgrounds(current, patch) {
	if (patch === null) return undefined;
	const next = { ...(isObject(current) ? current : {}) };
	for (const [scope, background] of Object.entries(patch)) {
		if (background === null) delete next[scope]; else next[scope] = background;
	}
	return Object.keys(next).length > 0 ? next : undefined;
}

export function servedBackgrounds(stored) {
	const served = {};
	if (!isObject(stored)) return served;
	for (const scope of BACKGROUND_SCOPES) {
		if (Object.hasOwn(stored, scope) && validateBackground(stored[scope], scope).ok) served[scope] = stored[scope];
	}
	return served;
}
