/**
 * An app's widget surface (ruling apps-os AO58; groot ADR 0087 RL9, RL10): the shape a record may
 * store for it and the one question that decides whether it may be framed, "is this another
 * site than ours". The bridge's save path and the app's own render rule both read this file, so
 * the two cannot disagree. Browser-safe: no imports, no Node API.
 *
 * A widget is framed with `allow-scripts allow-same-origin`. A frame from our own site holding
 * both can reach the app's cookies and storage, so it is refused when it is saved and again
 * when it is drawn.
 */

/**
 * The sizes a widget surface may take, read by this write policy and by the app's reader
 * (appMeta.ts). `span` is in tiles of the Apps desktop, both ways.
 */
export const APP_WIDGET_LIMITS = Object.freeze({ path: 256, span: 12 });

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** @param {string} hostname */
function plainHost(hostname) {
	return String(hostname).trim().toLowerCase().replace(/\.$/, '');
}

/**
 * The site a host belongs to: an address or a bare name is its own site, any other name is its
 * last two labels.
 *
 * Caveat: there is no public suffix list here. Under a shared suffix (`*.co.uk`, `*.github.io`,
 * `*.fly.dev`) every tenant reads as one site, so when osionos itself is served from such a
 * name, a widget hosted by another tenant of that suffix is refused although a browser would
 * call it cross-site. The error is on the refusing side only: two hosts of one registrable
 * domain always share their last two labels. The way out is an address of the widget's own.
 * @param {string} hostname as `URL.hostname` prints it
 */
export function siteOfHost(hostname) {
	const host = plainHost(hostname);
	if (host.startsWith('[') || IPV4.test(host)) return host;
	const labels = host.split('.');
	return labels.length <= 2 ? host : labels.slice(-2).join('.');
}

/**
 * True when `hostname` is on the site of any of our own hosts.
 * Caveat: literal hosts only. A foreign name that resolves to one of our addresses passes.
 * @param {string} hostname @param {readonly string[]} ownHosts
 */
export function isOwnSite(hostname, ownHosts) {
	const site = siteOfHost(hostname);
	return ownHosts.some((own) => siteOfHost(own) === site);
}

/** @param {string} text a url, an origin, or a bare host with an optional port */
function hostOf(text) {
	try {
		return plainHost(new URL(text.includes('://') ? text : `http://${text}`).hostname);
	} catch {
		return '';
	}
}

/**
 * The hosts named by a list of urls, origins or bare hosts, in order, without repeats.
 * @param {readonly unknown[]} candidates @returns {string[]}
 */
export function hostsOf(candidates) {
	const hosts = candidates.map((value) => (typeof value === 'string' && value.trim() ? hostOf(value.trim()) : '')).filter(Boolean);
	return [...new Set(hosts)];
}

/** @param {string} message */
const refused = (message) => ({ ok: false, message });
const isSpan = (value) => Number.isInteger(value) && value >= 1 && value <= APP_WIDGET_LIMITS.span;

/** @param {unknown} raw */
function cleanWidget(raw) {
	if (raw === undefined || raw === null) return { ok: true, widget: null };
	if (typeof raw !== 'object' || Array.isArray(raw)) return refused('A widget is a path and a size.');
	const { path, w, h } = raw;
	// Stored as given: the app applies its path rules at read time (AO18), as for a health path.
	if (typeof path !== 'string' || path.length === 0 || path.length > APP_WIDGET_LIMITS.path) return refused(`A widget path is text of at most ${APP_WIDGET_LIMITS.path} characters.`);
	if (!isSpan(w) || !isSpan(h)) return refused(`A widget is between 1 and ${APP_WIDGET_LIMITS.span} tiles wide and tall.`);
	return { ok: true, widget: { path, w, h } };
}

/**
 * The `surfaces` value a write stores, with unknown keys dropped.
 * @param {unknown} raw
 * @returns {{ ok: true, surfaces: { window: boolean, widget: { path: string, w: number, h: number } | null } } | { ok: false, message: string }}
 */
export function cleanSurfaces(raw) {
	if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return refused('An app\'s surfaces are a window switch and a widget.');
	if (raw.window !== undefined && typeof raw.window !== 'boolean') return refused('The window switch is on or off.');
	const cleaned = cleanWidget(raw.widget);
	if (!cleaned.ok) return cleaned;
	return { ok: true, surfaces: { window: raw.window !== false, widget: cleaned.widget } };
}

/**
 * Why a record with these surfaces and addresses cannot be saved, or null when it can (RL10).
 * @param {unknown} surfaces @param {readonly unknown[]} urls @param {readonly string[]} ownHosts
 * @returns {string | null}
 */
export function widgetSiteRefusal(surfaces, urls, ownHosts) {
	if (!surfaces || typeof surfaces !== 'object' || !surfaces.widget || ownHosts.length === 0) return null;
	const onOurs = hostsOf(urls).some((host) => isOwnSite(host, ownHosts));
	return onOurs ? 'A widget is shown inside the app, so it cannot come from the app\'s own site. Remove the widget, or use an address elsewhere.' : null;
}
