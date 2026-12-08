/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   bridge-cors-origin.mjs                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/30 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/30 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Many bridge modules are built once with the static config (bridge-perms even reads its own
 * env), so their replies name the bridge's default origin. A desktop (app://osionos) or
 * localhost caller then has those replies discarded by the browser: Settings, AI connections
 * and sharing showed "Failed to fetch" in the desktop app (2026-10-30, live bridge). The server
 * entry wraps each response so the origin header is the one allowed for this request,
 * whichever module writes it.
 */
const isOriginHeader = (name) => String(name).toLowerCase() === 'access-control-allow-origin';

export function answerWithOrigin(response, origin) {
	const setHeader = response.setHeader.bind(response);
	response.setHeader = (name, value) => setHeader(name, isOriginHeader(name) ? origin : value);
	const writeHead = response.writeHead.bind(response);
	response.writeHead = (status, ...rest) => {
		for (const headers of rest) {
			if (!headers || typeof headers !== 'object' || Array.isArray(headers)) continue;
			for (const name of Object.keys(headers)) if (isOriginHeader(name)) headers[name] = origin;
		}
		return writeHead(status, ...rest);
	};
}

const LOOPBACK_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/i;
const DESKTOP_ORIGIN = /^(tauri:\/\/localhost|https?:\/\/tauri\.localhost|app:\/\/osionos)$/i;

/**
 * The config a request's reply uses. By default a loopback, Tauri or desktop origin is
 * reflected: local dev servers and the desktop app share one bridge. With strictOrigin
 * (the localhost edition) only config.allowedOrigin is ever named.
 */
export function requestOriginConfig(config, request) {
	if (config.strictOrigin) return config;
	const origin = String(request.headers.origin ?? '');
	if (LOOPBACK_ORIGIN.test(origin) || DESKTOP_ORIGIN.test(origin)) return { ...config, allowedOrigin: origin };
	return config;
}

/**
 * Why a strictOrigin bridge refuses this request, or null to serve it. A foreign Origin is
 * refused before any handler runs: hiding the reply is not enough, because a simple
 * cross-site POST still executes. A Host other than this loopback port is DNS rebinding:
 * a foreign name resolved to 127.0.0.1. A request with no Origin (the gateway, curl) passes.
 */
export function strictOriginRefusal(config, request) {
	if (!config.strictOrigin) return null;
	const host = String(request.headers.host ?? '').toLowerCase();
	if (host !== `127.0.0.1:${config.port}` && host !== `localhost:${config.port}`) return { status: 421, message: 'This bridge answers only its loopback address.' };
	const origin = request.headers.origin;
	if (origin !== undefined && origin !== config.allowedOrigin) return { status: 403, message: 'This origin may not call this bridge.' };
	return null;
}
