/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   media-storage.mjs                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The storage router in memory as a fetchImpl: bucket ensure, owner-prefixed object
// PUT/GET/DELETE and GET /list/:bucket, the same shapes the grobase router answers.

/** `objects` maps `{owner}/{key}` → {body, contentType, lastModified}. */
export function fakeMediaStorage(objects = new Map(), { clock = () => Date.now() } = {}) {
	return async (input, init = {}) => {
		const url = new URL(String(input));
		const method = (init.method || 'GET').toUpperCase();
		const owner = init.headers?.['x-user-id'];
		if (url.pathname.includes('/bucket/') && method === 'POST') {
			return new Response('{"created":false}', { status: 200 });
		}
		if (/\/list\/[^/]+$/.test(url.pathname) && method === 'GET') {
			const prefix = `${owner}/${url.searchParams.get('prefix') ?? ''}`;
			const listed = [...objects].filter(([key]) => key.startsWith(prefix)).map(([key, stored]) => ({
				key: key.slice(owner.length + 1),
				size: stored.body.length,
				lastModified: new Date(stored.lastModified).toISOString(),
			}));
			return new Response(JSON.stringify({ objects: listed }), { status: 200 });
		}
		const match = /\/object\/[^/]+\/(.+)$/.exec(url.pathname);
		if (!match) return new Response('unexpected', { status: 500 });
		const key = `${owner}/${decodeURIComponent(match[1])}`;
		if (method === 'PUT') {
			objects.set(key, { body: Buffer.from(init.body), contentType: init.headers?.['content-type'], lastModified: clock() });
			return new Response('{"ok":true}', { status: 200 });
		}
		if (method === 'DELETE') {
			objects.delete(key);
			return new Response('{"ok":true}', { status: 200 });
		}
		const stored = objects.get(key);
		if (!stored) return new Response('missing', { status: 404 });
		return new Response(stored.body, { status: 200, headers: { 'content-type': stored.contentType } });
	};
}
