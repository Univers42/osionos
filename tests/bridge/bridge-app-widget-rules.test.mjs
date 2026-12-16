import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APP_WIDGET_LIMITS, cleanSurfaces, hostsOf, isOwnSite, siteOfHost } from '../../scripts/bridge-app-widget-rules.mjs';
import { customAppWrite } from '../../scripts/bridge-custom-app-rules.mjs';

// Ruling apps-os AO58 (RL10 of groot ADR 0087): a widget is framed with allow-same-origin, which
// is acceptable only for a frame from another site. These are the rules both the bridge's save
// path and the app's own render rule apply.

test('siteOfHost is the last two labels of a name, and the whole of an address or a bare name', () => {
	assert.equal(siteOfHost('app.osionos.example'), 'osionos.example');
	assert.equal(siteOfHost('a.b.c.osionos.example'), 'osionos.example');
	assert.equal(siteOfHost('OSIONOS.example.'), 'osionos.example');
	assert.equal(siteOfHost('localhost'), 'localhost');
	assert.equal(siteOfHost('203.0.113.7'), '203.0.113.7');
	assert.equal(siteOfHost('[2001:db8::1]'), '[2001:db8::1]');
});

test('isOwnSite: the same site as any of our hosts, never merely the same suffix of an address', () => {
	const own = ['app.osionos.example', 'api.osionos.example', '203.0.113.7', 'mini-baas-kong'];
	for (const host of ['app.osionos.example', 'osionos.example', 'evil.osionos.example', 'API.osionos.example.', '203.0.113.7', 'mini-baas-kong']) {
		assert.equal(isOwnSite(host, own), true, host);
	}
	for (const host of ['osionos.example.org', 'notosionos.example', 'example', '203.0.113.8', '113.7', 'kong']) {
		assert.equal(isOwnSite(host, own), false, host);
	}
	assert.equal(isOwnSite('anything.example', []), false);
});

test('hostsOf reads hosts out of urls, origins and bare names, and drops what is neither', () => {
	assert.deepEqual(
		hostsOf(['https://app.osionos.example/x', 'http://203.0.113.7:8443', 'osionos.example', ' api.osionos.example:4000 ', '', undefined, 'app://osionos', 'https://app.osionos.example']),
		['app.osionos.example', '203.0.113.7', 'osionos.example', 'api.osionos.example', 'osionos'],
	);
});

test('cleanSurfaces keeps a well-formed widget and says what is wrong with the rest', () => {
	assert.deepEqual(cleanSurfaces({ window: false, widget: { path: '/tile', w: 3, h: 2, extra: 1 } }), { ok: true, surfaces: { window: false, widget: { path: '/tile', w: 3, h: 2 } } });
	assert.deepEqual(cleanSurfaces({}), { ok: true, surfaces: { window: true, widget: null } });
	assert.deepEqual(cleanSurfaces({ widget: null }), { ok: true, surfaces: { window: true, widget: null } });
	const span = APP_WIDGET_LIMITS.span;
	const refused = [
		null, 'x', [], { window: 'yes' }, { widget: 'x' }, { widget: [] },
		{ widget: { path: '', w: 1, h: 1 } }, { widget: { path: 7, w: 1, h: 1 } },
		{ widget: { path: `/${'a'.repeat(APP_WIDGET_LIMITS.path)}`, w: 1, h: 1 } },
		{ widget: { path: '/t', w: 0, h: 1 } }, { widget: { path: '/t', w: 1, h: span + 1 } },
		{ widget: { path: '/t', w: 1.5, h: 1 } }, { widget: { path: '/t', w: '2', h: 1 } },
	];
	for (const raw of refused) {
		const result = cleanSurfaces(raw);
		assert.equal(result.ok, false, JSON.stringify(raw));
		assert.equal(typeof result.message, 'string');
	}
});

const prop = (key, value) => ({ key, label: key, type: 'text', value });
const custom = (url, extra = []) => [prop('custom', true), prop('launchKind', 'external'), prop('launchUrl', url), ...extra];
const valueOf = (properties, key) => properties.find((p) => p.key === key)?.value;
const WIDGET = { window: true, widget: { path: '/tile', w: 2, h: 2 } };
const OWN = { ownHosts: ['app.osionos.example', 'api.osionos.example'] };

test('customAppWrite stores a cleaned widget surface on a custom app', () => {
	const stored = { properties: custom('https://tool.example/'), visibility: 'private' };
	const result = customAppWrite(stored, { properties: custom('https://tool.example/', [prop('surfaces', { widget: { path: '/tile', w: 2, h: 2, junk: true } })]) }, OWN);
	assert.equal(result.ok, true);
	assert.deepEqual(valueOf(result.patch.properties, 'surfaces'), WIDGET);
});

test('customAppWrite refuses a malformed surface (400)', () => {
	const stored = { properties: custom('https://tool.example/'), visibility: 'private' };
	const result = customAppWrite(stored, { properties: custom('https://tool.example/', [prop('surfaces', { widget: { path: '/tile', w: 99, h: 2 } })]) }, OWN);
	assert.equal(result.ok, false);
	assert.equal(result.status, 400);
});

test('a save that leaves surfaces out keeps the stored widget: an older editor cannot erase it', () => {
	const stored = { properties: custom('https://tool.example/', [prop('surfaces', WIDGET)]), visibility: 'private' };
	const result = customAppWrite(stored, { properties: custom('https://tool.example/') }, OWN);
	assert.equal(result.ok, true);
	assert.deepEqual(valueOf(result.patch.properties, 'surfaces'), WIDGET);
	const removed = customAppWrite(stored, { properties: custom('https://tool.example/', [prop('surfaces', { widget: null })]) }, OWN);
	assert.deepEqual(valueOf(removed.patch.properties, 'surfaces'), { window: true, widget: null });
});

test('a widget from our own site is refused, whichever write brings the two together (RL10)', () => {
	const plain = { properties: custom('https://tool.example/'), visibility: 'private' };
	const widgetOnOurs = customAppWrite({ properties: custom('https://evil.osionos.example/'), visibility: 'private' }, { properties: custom('https://evil.osionos.example/', [prop('surfaces', WIDGET)]) }, OWN);
	assert.equal(widgetOnOurs.ok, false);
	assert.equal(widgetOnOurs.status, 400);
	assert.match(widgetOnOurs.message, /widget/i);

	// The widget is already stored; the address moves onto our site.
	const withWidget = { properties: custom('https://tool.example/', [prop('surfaces', WIDGET)]), visibility: 'private' };
	const moved = customAppWrite(withWidget, { properties: custom('https://api.osionos.example/') }, OWN);
	assert.equal(moved.ok, false);
	assert.equal(moved.status, 400);

	// Any address of the list counts, not only the first.
	const second = customAppWrite(plain, { properties: [...custom('https://tool.example/'), prop('surfaces', WIDGET), prop('endpoints', [{ url: 'https://tool.example/' }, { url: 'https://app.osionos.example/' }])] }, OWN);
	assert.equal(second.ok, false);

	// Without a widget, an address on our site is a Link like any other.
	const link = customAppWrite(plain, { properties: custom('https://evil.osionos.example/') }, OWN);
	assert.equal(link.ok, true);
	// A widget on another site is kept.
	const elsewhere = customAppWrite(plain, { properties: custom('https://tool.example/', [prop('surfaces', WIDGET)]) }, OWN);
	assert.equal(elsewhere.ok, true);
});

test('a non-custom row is not ruled on here: its surfaces pass through', () => {
	const stored = { properties: [prop('identifier', 'app.x')], visibility: 'private' };
	const result = customAppWrite(stored, { properties: [prop('identifier', 'app.x'), prop('surfaces', WIDGET)] }, OWN);
	assert.equal(result.ok, true);
	assert.deepEqual(valueOf(result.patch.properties, 'surfaces'), WIDGET);
});

// Ruling apps-os AO106: the bridge's own markdown engine (pages made from an .omd or markdown
// body) keeps an app widget reference exactly and never grows a preview for it.
test('the bridge engine keeps an app widget reference exactly, with no preview snapshot (AO106)', async () => {
	const { markdownImportBlocks } = await import('../../scripts/bridge-markdown-engine.mjs');
	const refs = ['osionos-app:0b9f3a52-6c1d-4e8a-9f47-2d5c8e1a7b30', 'osionos-app:'];
	for (const content of refs) {
		const forged = { content, embed: { url: 'https://203.0.113.7/', title: 'x', player: { src: 'https://203.0.113.7/' } }, embedHeight: 300 };
		for (const fence of [{ content }, forged]) {
			const [block, ...rest] = markdownImportBlocks('```osiembed\n' + JSON.stringify(fence) + '\n```\n');
			assert.deepEqual(rest, []);
			assert.equal(block.type, 'embed');
			assert.equal(block.content, content);
		}
	}
});
