import { test } from 'node:test';
import assert from 'node:assert/strict';
import { customAppWrite, isCustomAppProperties, normalizeAppAddress } from '../../scripts/bridge-custom-app-rules.mjs';

// RL3 / RL7 truth table (groot ADR 0087): a Link address is accepted, normalised and
// flagged private, or refused with a reason. Every row is one fuzz class.
const ACCEPTED = [
	['example.com', 'https://example.com/', 'example.com', false],
	['https://example.com/app?x=1#y', 'https://example.com/app?x=1#y', 'example.com', false],
	['http://example.com', 'http://example.com/', 'example.com', false],
	['example.com:8080', 'https://example.com:8080/', 'example.com:8080', false],
	['HTTPS://EXAMPLE.COM:443/', 'https://example.com/', 'example.com', false],
	['http://example.com:80/', 'http://example.com/', 'example.com', false],
	['bücher.example', 'https://xn--bcher-kva.example/', 'xn--bcher-kva.example', false],
	['192.168.1.20:8123', 'https://192.168.1.20:8123/', '192.168.1.20:8123', true],
	['http://10.0.0.5', 'http://10.0.0.5/', '10.0.0.5', true],
	['3232235796', 'https://192.168.1.20/', '192.168.1.20', true],
	['0300.0250.1.024', 'https://192.168.1.20/', '192.168.1.20', true],
	['0xC0A80114', 'https://192.168.1.20/', '192.168.1.20', true],
	['100.64.1.2', 'https://100.64.1.2/', '100.64.1.2', true],
	['8.8.8.8', 'https://8.8.8.8/', '8.8.8.8', false],
	['[2001:4860::8888]:8443', 'https://[2001:4860::8888]:8443/', '[2001:4860::8888]:8443', false],
	['[fd00::1]', 'https://[fd00::1]/', '[fd00::1]', true],
	['[::ffff:192.168.1.2]', 'https://[::ffff:c0a8:102]/', '[::ffff:c0a8:102]', true],
	['[64:ff9b::808:808]', 'https://[64:ff9b::808:808]/', '[64:ff9b::808:808]', false],
];

const REFUSED = [
	['', 'empty'],
	['   ', 'empty'],
	['exa mple.com', 'whitespace'],
	['example.com\u0000', 'whitespace'],
	['ftp://example.com', 'scheme'],
	['javascript:alert(1)', 'scheme'],
	['data:text/html,x', 'scheme'],
	['https://user:pw@example.com', 'userinfo'],
	['user@example.com', 'userinfo'],
	['https://@example.com', 'userinfo'],
	['localhost', 'host'],
	['http://localhost:3000', 'host'],
	['app.localhost', 'host'],
	['db.internal', 'host'],
	['printer.local', 'host'],
	['nas.home.arpa', 'host'],
	['intranet', 'host'],
	['127.0.0.1', 'address'],
	['2130706433', 'address'],
	['0x7f.1', 'address'],
	['0.0.0.0', 'address'],
	['[::1]', 'address'],
	['[::]', 'address'],
	['[::ffff:127.0.0.1]', 'address'],
	['[::127.0.0.1]', 'address'],
	['[2002:7f00:1::]', 'address'],
	['[64:ff9b::7f00:1]', 'address'],
	['224.0.0.1', 'address'],
	['255.255.255.255', 'address'],
	['[ff02::1]', 'address'],
	['[fe80::1%25eth0]', 'zone'],
	// Link-local, incl. cloud metadata, is refused in every spelling (ADR 0087 RL7 amendment 2026-12-08).
	['169.254.169.254', 'address'],
	['http://169.254.169.254/latest/meta-data', 'address'],
	['169.254.1.1', 'address'],
	['169.254.10.1', 'address'],
	['2852039166', 'address'],
	['0xA9FEA9FE', 'address'],
	['0251.0376.0251.0376', 'address'],
	['[fe80::1]', 'address'],
	['[febf::1]', 'address'],
	['[::ffff:169.254.169.254]', 'address'],
	['[::ffff:a9fe:a9fe]', 'address'],
	['[::169.254.169.254]', 'address'],
	['[2002:a9fe:a9fe::]', 'address'],
	['[64:ff9b::a9fe:a9fe]', 'address'],
	['example.com:0', 'port'],
	['example.com:99999', 'invalid'],
	[`https://example.com/${'a'.repeat(2100)}`, 'length'],
];

test('normalizeAppAddress accepts and normalises a Link address (RL3, RL7)', () => {
	for (const [input, url, displayHost, isPrivate] of ACCEPTED) {
		assert.deepEqual(normalizeAppAddress(input), { ok: true, url, displayHost, isPrivate }, input);
	}
});

test('normalizeAppAddress refuses unsafe or unreachable addresses with a reason (RL3)', () => {
	for (const [input, reason] of REFUSED) {
		const result = normalizeAppAddress(input);
		assert.equal(result.ok, false, input);
		assert.equal(result.reason, reason, input);
		assert.equal(typeof result.message, 'string', input);
	}
});

test('normalizeAppAddress refuses a non-string', () => {
	assert.equal(normalizeAppAddress(undefined).ok, false);
	assert.equal(normalizeAppAddress(42).ok, false);
});

const prop = (key, value) => ({ key, label: key, type: 'text', value });
const custom = (url, extra = []) => [prop('custom', true), prop('launchKind', 'external'), prop('launchUrl', url), ...extra];
const valueOf = (properties, key) => properties.find((p) => p.key === key)?.value;

test('isCustomAppProperties reads the stored custom flag only', () => {
	assert.equal(isCustomAppProperties(custom('https://a.example/')), true);
	assert.equal(isCustomAppProperties([prop('custom', 'true')]), false);
	assert.equal(isCustomAppProperties(null), false);
});

test('customAppWrite leaves a non-custom row untouched but strips a smuggled custom flag', () => {
	const stored = { properties: [prop('launchKind', 'embed')], visibility: 'public' };
	assert.deepEqual(customAppWrite(stored, { title: 'x' }), { ok: true, patch: { title: 'x' } });
	const smuggled = customAppWrite(stored, { properties: [prop('custom', true), prop('launchKind', 'embed')] });
	assert.equal(smuggled.ok, true);
	assert.equal(valueOf(smuggled.patch.properties, 'custom'), undefined);
});

test('customAppWrite refuses publishing a custom app (RL22: disabled)', () => {
	const stored = { properties: custom('https://a.example/'), visibility: 'private' };
	const result = customAppWrite(stored, { visibility: 'public' });
	assert.equal(result.ok, false);
	assert.equal(result.status, 403);
	const published = customAppWrite(stored, { properties: custom('https://a.example/', [prop('published', true)]) });
	assert.equal(published.ok, false);
	assert.equal(published.status, 403);
});

test('customAppWrite re-imposes custom + external and validates a changed launchUrl (RL23, P3)', () => {
	const stored = { properties: custom('https://a.example/'), visibility: 'private' };
	const renamed = customAppWrite(stored, { properties: [prop('launchKind', 'embed'), prop('launchUrl', 'https://a.example/')] });
	assert.equal(renamed.ok, true);
	assert.equal(valueOf(renamed.patch.properties, 'custom'), true);
	assert.equal(valueOf(renamed.patch.properties, 'launchKind'), 'external');
	const bad = customAppWrite(stored, { properties: custom('http://localhost:3000') });
	assert.equal(bad.ok, false);
	assert.equal(bad.status, 400);
	const good = customAppWrite(stored, { properties: custom('b.example:8080') });
	assert.equal(good.ok, true);
	assert.equal(valueOf(good.patch.properties, 'launchUrl'), 'https://b.example:8080/');
	assert.equal(good.patch.visibility, undefined);
});

test('customAppWrite reverts a shared custom app to private when launchUrl changes (RL23)', () => {
	const stored = { properties: custom('https://a.example/'), visibility: 'shared' };
	const result = customAppWrite(stored, { properties: custom('https://b.example/') });
	assert.equal(result.ok, true);
	assert.equal(result.patch.visibility, 'private');
	assert.deepEqual(result.patch.collaborators, []);
	const same = customAppWrite(stored, { properties: custom('https://a.example/') });
	assert.equal(same.patch.visibility, undefined);
});

test('customAppWrite refuses a launchUrl changed to a link-local address (400)', () => {
	const stored = { properties: custom('https://a.example/'), visibility: 'shared' };
	for (const url of ['http://169.254.169.254/', 'https://[fe80::1]/', 'https://[::ffff:169.254.169.254]/']) {
		const result = customAppWrite(stored, { properties: custom(url) });
		assert.equal(result.ok, false, url);
		assert.equal(result.status, 400, url);
	}
});

test('RFC1918 and CGNAT stay accepted and flagged (RL7)', () => {
	for (const input of ['10.1.2.3', '172.16.0.1', '172.31.255.1', '192.168.0.1', '100.64.0.1', '100.127.255.254']) {
		assert.equal(normalizeAppAddress(input).isPrivate, true, input);
	}
});
