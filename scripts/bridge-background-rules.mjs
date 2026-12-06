/**
 * The persisted shape of a background (groot track H, H3 HC18): a closed union, checked here
 * by the bridge before it stores one and by the app before it draws one. Nothing in a valid
 * value is CSS: patterns are registry ids, colours are palette token names, a photo is either
 * a bridge upload path or an images.unsplash.com URL in a strict charset, so the renderer can
 * put it in url("…") without an escape path out of the string.
 * Browser-safe: no imports, no Node API.
 *
 * Caveat: the Unsplash grammar refuses some URLs Unsplash itself serves (a query value with a
 * `+`, `,` or `:`, a path over 600 characters); such a photo cannot be chosen and the picker
 * keeps the previous value rather than storing a repaired one.
 */

export const HERO_PATTERN_IDS = Object.freeze([
	'4-point-stars', 'aztec', 'bamboo', 'brick-wall', 'bubbles', 'charlie-brown', 'circuit-board',
	'diagonal-stripes', 'endless-clouds', 'glamorous', 'graph-paper', 'happy-intersection', 'hexagons',
	'hideout', 'houndstooth', 'jigsaw', 'leaf', 'morphing-diamonds', 'overlapping-circles', 'plus',
	'polka-dots', 'signal', 'temple', 'texture', 'tic-tac-toe', 'wiggle', 'zig-zag',
]);
export const GEO_STYLES = Object.freeze(['hexagons', 'triangles', 'squares', 'diamonds', 'circles']);
export const PALETTE_TOKENS = Object.freeze([
	'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red', 'accent',
]);
export const BACKGROUND_SCOPES = Object.freeze(['workspace', 'messenger', 'sidebar']);
/** The max keeps body text AA over any tint ink on any tint fill in every palette (tests/canvas/background-contrast.test.ts). */
export const PATTERN_OPACITY = Object.freeze({ min: 0.04, max: 0.14 });

/** Where an Unsplash photo may be set: only where its credit line is drawn next to it (HC16). */
const UNSPLASH_SCOPES = new Set(['page', 'workspace']);
const UPLOAD_PATH = /^\/api\/media\/uploads\/[0-9a-f-]{36}\/[0-9a-f]{64}\.[a-z0-9]{1,8}$/i;
const UNSPLASH_URL = /^https:\/\/images\.unsplash\.com\/[A-Za-z0-9._~/-]+(?:\?[A-Za-z0-9._~=&%-]*)?$/;
const UNSPLASH_ID = /^[A-Za-z0-9_-]{1,64}$/;
const UNSPLASH_USERNAME = /^[A-Za-z0-9_-]{1,64}$/;
const PATTERN_IDS = new Set([
	...HERO_PATTERN_IDS.map((slug) => `hero-${slug}`),
	...GEO_STYLES.map((style) => `geo-${style}`),
]);
const TOKENS = new Set(PALETTE_TOKENS);

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isToken = (value) => typeof value === 'string' && TOKENS.has(value);
const optional = (value, check) => value === undefined || check(value);
const onlyKeys = (value, keys) => Object.keys(value).every((key) => keys.includes(key));

function isOpacity(value) {
	return typeof value === 'number' && value >= PATTERN_OPACITY.min && value <= PATTERN_OPACITY.max;
}

function isCredit(value) {
	return isObject(value) && onlyKeys(value, ['name', 'username'])
		&& typeof value.name === 'string' && value.name.trim().length > 0 && value.name.length <= 80
		&& ![...value.name].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
		&& typeof value.username === 'string' && UNSPLASH_USERNAME.test(value.username);
}

/** @type {Record<string, (value: Record<string, unknown>) => boolean>} */
const SHAPES = {
	none: (value) => onlyKeys(value, ['kind']),
	pattern: (value) => onlyKeys(value, ['kind', 'id', 'fg', 'bg', 'opacity'])
		&& typeof value.id === 'string' && PATTERN_IDS.has(value.id)
		&& optional(value.fg, isToken) && optional(value.bg, isToken) && optional(value.opacity, isOpacity),
	solid: (value) => onlyKeys(value, ['kind', 'token']) && isToken(value.token),
	gradient: (value) => onlyKeys(value, ['kind', 'from', 'to', 'angle'])
		&& isToken(value.from) && isToken(value.to)
		&& optional(value.angle, (angle) => Number.isInteger(angle) && angle >= 0 && angle < 360),
	media: (value) => onlyKeys(value, ['kind', 'mediaId'])
		&& typeof value.mediaId === 'string' && UPLOAD_PATH.test(value.mediaId),
	unsplash: (value) => onlyKeys(value, ['kind', 'id', 'url', 'credit'])
		&& typeof value.id === 'string' && UNSPLASH_ID.test(value.id)
		&& typeof value.url === 'string' && value.url.length <= 600 && UNSPLASH_URL.test(value.url)
		&& isCredit(value.credit),
};

/**
 * @param {unknown} value
 * @param {'page' | 'workspace' | 'messenger' | 'sidebar'} scope
 * @returns {{ ok: true, value: unknown } | { ok: false, error: string }}
 */
export function validateBackground(value, scope) {
	if (!isObject(value) || typeof value.kind !== 'string' || !Object.hasOwn(SHAPES, value.kind)) {
		return { ok: false, error: 'background must be one of none, pattern, solid, gradient, media, unsplash.' };
	}
	if (!SHAPES[value.kind](value)) return { ok: false, error: `background ${value.kind} has an invalid field.` };
	if (value.kind === 'unsplash' && !UNSPLASH_SCOPES.has(scope)) {
		return { ok: false, error: `an Unsplash photo needs its credit shown; ${scope} has no credit line.` };
	}
	return { ok: true, value };
}

/** The workspace's `backgrounds` setting: any subset of BACKGROUND_SCOPES, each one valid. */
export function validateBackgrounds(value) {
	if (!isObject(value)) return { ok: false, error: 'backgrounds must be an object.' };
	for (const [scope, background] of Object.entries(value)) {
		if (!BACKGROUND_SCOPES.includes(scope)) return { ok: false, error: `${scope} is not a background scope.` };
		const checked = validateBackground(background, scope);
		if (!checked.ok) return checked;
	}
	return { ok: true, value };
}
