import ROUTES from "./localFilesRoutes.json" with { type: "json" };

/**
 * The files-only Local edition (groot ADR 0092) answers a short list of routes on
 * app://osionos; everything else is a 404 `not_served`, and Chromium logs every 404 as a
 * console error. In that edition only, a request for a route off this list is answered here
 * with the same 404 and never reaches the network. The list is the one the local API serves
 * (apps/osionos-electron/native/localApi.mjs; a test there holds the two equal).
 * Any other edition gets its fetch back unchanged.
 */

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const PAGE_ID = /^\/api\/pages\/[^/]+$/;
const SERVED = new Set<string>(ROUTES);

export function servedLocally(method: string, pathname: string): boolean {
  const verb = method.toUpperCase();
  const path = pathname.replace(/\/+$/, "") || "/";
  return SERVED.has(`${verb} ${path}`) || (PAGE_ID.test(path) && SERVED.has(`${verb} /api/pages/:id`));
}

export function localFilesOnlyFetch(apiBase: string, inner: FetchLike): FetchLike {
  if (!apiBase.startsWith("app://")) return inner;
  return (input, init) => {
    if (servedLocally(init?.method ?? "GET", new URL(input, apiBase).pathname)) return inner(input, init);
    return Promise.resolve(new Response('{"error":"not_served"}', { status: 404, headers: { "content-type": "application/json" } }));
  };
}
