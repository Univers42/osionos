// H3 HC18: a persisted background is a closed union. Anything outside it (a raw URL, a CSS
// string, an unknown id or key) is refused, never repaired.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	BACKGROUND_SCOPES,
	HERO_PATTERN_IDS,
	validateBackground,
	validateBackgrounds,
} from '../../scripts/bridge-background-rules.mjs';

const UPLOAD = '/api/media/uploads/0b7c3c1e-2a57-4c4e-9d3b-3f0f8d2a9c11/' + 'a'.repeat(64) + '.jpg';
const UNSPLASH = {
	kind: 'unsplash', id: 'Abc_12-x',
	url: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?ixid=M3w1&w=1600&q=80',
	credit: { name: 'Jane Doe', username: 'jane_doe' },
};

test('every value of the union is accepted as given', () => {
	for (const value of [
		{ kind: 'none' },
		{ kind: 'pattern', id: 'hero-wiggle' },
		{ kind: 'pattern', id: 'geo-hexagons', fg: 'blue', bg: 'gray', opacity: 0.14 },
		{ kind: 'solid', token: 'yellow' },
		{ kind: 'gradient', from: 'pink', to: 'purple', angle: 135 },
		{ kind: 'media', mediaId: UPLOAD },
		UNSPLASH,
	]) assert.deepEqual(validateBackground(value, 'page'), { ok: true, value });
});

test('the vendored set is the registry the server knows', () => {
	assert.ok(HERO_PATTERN_IDS.includes('wiggle'));
	assert.ok(!HERO_PATTERN_IDS.includes('topography'), 'not vendored');
	assert.equal(validateBackground({ kind: 'pattern', id: 'hero-topography' }, 'page').ok, false);
});

test('raw URLs, CSS strings and smuggled keys are refused', () => {
	for (const value of [
		null, 'url(https://evil.example/x.png)', { kind: 'image', url: 'https://evil.example' },
		{ kind: 'solid', token: '#ff0000' }, { kind: 'solid', token: 'red;background:url(x)' },
		{ kind: 'solid', token: 'red', css: 'x' },
		{ kind: 'pattern', id: 'hero-wiggle', opacity: 0.15 },
		{ kind: 'pattern', id: 'hero-wiggle', opacity: '0.2' },
		{ kind: 'gradient', from: 'red', to: 'blue', angle: 400 },
		{ kind: 'media', mediaId: 'https://evil.example/a.jpg' },
		{ kind: 'media', mediaId: `${UPLOAD}?x=1` },
		{ ...UNSPLASH, url: 'https://evil.example/photo.jpg' },
		{ ...UNSPLASH, url: 'https://images.unsplash.com.evil.example/x' },
		{ ...UNSPLASH, url: 'https://images.unsplash.com/x")' },
		{ ...UNSPLASH, url: 'https://images.unsplash.com/x\\);' },
		{ ...UNSPLASH, credit: { name: 'Jane' } },
		{ ...UNSPLASH, credit: { name: 'J', username: 'bad name' } },
		{ ...UNSPLASH, id: '../x' },
	]) assert.equal(validateBackground(value, 'page').ok, false, JSON.stringify(value));
});

test('Unsplash only where its credit is shown: page and workspace, not sidebar or messenger', () => {
	assert.equal(validateBackground(UNSPLASH, 'workspace').ok, true);
	assert.equal(validateBackground(UNSPLASH, 'sidebar').ok, false);
	assert.equal(validateBackground(UNSPLASH, 'messenger').ok, false);
});

test('the workspace set: known scopes, each validated, page is not a workspace scope', () => {
	assert.deepEqual(BACKGROUND_SCOPES, ['workspace', 'messenger', 'sidebar']);
	const set = { workspace: { kind: 'solid', token: 'blue' }, sidebar: { kind: 'none' } };
	assert.deepEqual(validateBackgrounds(set), { ok: true, value: set });
	assert.equal(validateBackgrounds({ page: { kind: 'none' } }).ok, false);
	assert.equal(validateBackgrounds({ sidebar: UNSPLASH }).ok, false);
	assert.equal(validateBackgrounds([]).ok, false);
});
