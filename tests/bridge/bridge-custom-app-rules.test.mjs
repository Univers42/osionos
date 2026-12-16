import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appAddressChanged, customAppWrite, isCustomAppProperties, normalizeAppAddress } from '../../scripts/bridge-custom-app-rules.mjs';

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

test('customAppWrite refuses a loopback endpoint list unless allowLocal (AO15)', () => {
	const stored = { properties: custom('https://a.example/'), visibility: 'private' };
	const properties = [...custom('https://a.example/'), prop('endpoints', [{ url: 'http://127.0.0.1:8080' }])];
	const refused = customAppWrite(stored, { properties });
	assert.equal(refused.ok, false);
	assert.equal(refused.status, 400);
	const allowed = customAppWrite(stored, { properties }, { allowLocal: true });
	assert.equal(allowed.ok, true);
	assert.deepEqual(valueOf(allowed.patch.properties, 'endpoints'), [{ url: 'http://127.0.0.1:8080/' }]);
	assert.equal(valueOf(allowed.patch.properties, 'launchUrl'), 'http://127.0.0.1:8080/');
});

test('customAppWrite strips scope and localOnly; allowLocal re-imposes localOnly (AO13, AO15)', () => {
	const extras = [prop('localOnly', true), prop('scope', 'workspace:w1')];
	const storedCustom = { properties: custom('https://a.example/'), visibility: 'private' };
	const stripped = customAppWrite(storedCustom, { properties: [...custom('https://a.example/'), ...extras] });
	assert.equal(stripped.ok, true);
	assert.equal(valueOf(stripped.patch.properties, 'localOnly'), undefined);
	assert.equal(valueOf(stripped.patch.properties, 'scope'), undefined);
	const storedPlain = { properties: [prop('launchKind', 'embed')], visibility: 'public' };
	const plain = customAppWrite(storedPlain, { properties: [prop('launchKind', 'embed'), ...extras] });
	assert.equal(plain.ok, true);
	assert.equal(valueOf(plain.patch.properties, 'localOnly'), undefined);
	assert.equal(valueOf(plain.patch.properties, 'scope'), undefined);
	const local = customAppWrite(storedCustom, { properties: [...custom('https://a.example/'), prop('localOnly', false), prop('scope', 'workspace:w1')] }, { allowLocal: true });
	assert.equal(local.ok, true);
	assert.equal(valueOf(local.patch.properties, 'localOnly'), true);
	assert.equal(valueOf(local.patch.properties, 'scope'), undefined);
});

test('an incoming endpoint list sets launchUrl to its first url, whatever launchUrl said', () => {
	const stored = { properties: custom('https://a.example/'), visibility: 'private' };
	const properties = [...custom('https://ignored.example/'), prop('endpoints', [{ url: 'https://first.example/' }, { url: 'https://second.example/' }])];
	const result = customAppWrite(stored, { properties });
	assert.equal(result.ok, true);
	assert.equal(valueOf(result.patch.properties, 'launchUrl'), 'https://first.example/');
	assert.deepEqual(valueOf(result.patch.properties, 'endpoints'), [{ url: 'https://first.example/' }, { url: 'https://second.example/' }]);
});

test('a launchUrl-only change replaces the first stored endpoint url and keeps the rest', () => {
	const list = [
		{ url: 'https://a.example/', id: 'primary', label: 'Main', healthPath: '/health' },
		{ url: 'https://b.example/', id: 'second', label: 'Backup' },
	];
	const stored = { properties: custom('https://a.example/', [prop('endpoints', list)]), visibility: 'private' };
	const result = customAppWrite(stored, { properties: custom('https://c.example/') });
	assert.equal(result.ok, true);
	assert.equal(valueOf(result.patch.properties, 'launchUrl'), 'https://c.example/');
	assert.deepEqual(valueOf(result.patch.properties, 'endpoints'), [
		{ url: 'https://c.example/', id: 'primary', label: 'Main', healthPath: '/health' },
		{ url: 'https://b.example/', id: 'second', label: 'Backup' },
	]);
});

test('a healthPath-only change resets a workspace app to private; a title-only patch does not (AO16, RL23)', () => {
	const stored = { properties: custom('https://a.example/', [prop('endpoints', [{ url: 'https://a.example/', healthPath: '/old' }])]), visibility: 'workspace' };
	const properties = [...custom('https://a.example/'), prop('endpoints', [{ url: 'https://a.example/', healthPath: '/new' }])];
	const result = customAppWrite(stored, { properties });
	assert.equal(result.ok, true);
	assert.equal(result.patch.visibility, 'private');
	assert.deepEqual(result.patch.collaborators, []);
	const titled = customAppWrite(stored, { title: 'Renamed' });
	assert.equal(titled.ok, true);
	assert.equal(titled.patch.visibility, undefined);
});

test('customAppWrite drops extra endpoint keys and refuses malformed lists', () => {
	const stored = { properties: custom('https://a.example/'), visibility: 'private' };
	const write = (list) => customAppWrite(stored, { properties: [...custom('https://a.example/'), prop('endpoints', list)] });
	const dropped = write([{ url: 'https://a.example/', extra: 'x' }]);
	assert.equal(dropped.ok, true);
	assert.deepEqual(valueOf(dropped.patch.properties, 'endpoints'), [{ url: 'https://a.example/' }]);
	const nine = Array.from({ length: 9 }, (_, i) => ({ url: `https://h${i}.example/` }));
	const badLists = [nine, [], [{ url: 'https://a.example/', healthPath: `/${'a'.repeat(300)}` }], [null], [{ url: 'https://a.example/', id: 42 }], [{ url: 'https://a.example/', label: 'x'.repeat(201) }]];
	for (const list of badLists) {
		const result = write(list);
		assert.equal(result.ok, false, JSON.stringify(list));
		assert.equal(result.status, 400, JSON.stringify(list));
	}
});

test('appAddressChanged compares effective ordered url + healthPath pairs (AO16)', () => {
	const base = custom('https://a.example/');
	assert.equal(appAddressChanged(base, [...base, prop('endpoints', [{ url: 'https://a.example/' }])]), false);
	const withHealth = (healthPath) => [...base, prop('endpoints', [{ url: 'https://a.example/', healthPath }])];
	assert.equal(appAddressChanged(withHealth('/old'), withHealth('/new')), true);
	const two = [{ url: 'https://a.example/' }, { url: 'https://b.example/' }];
	assert.equal(appAddressChanged([...base, prop('endpoints', two)], [...base, prop('endpoints', [two[1], two[0]])]), true);
	assert.equal(appAddressChanged([...base, prop('endpoints', two)], [...base, prop('endpoints', two)]), false);
});
