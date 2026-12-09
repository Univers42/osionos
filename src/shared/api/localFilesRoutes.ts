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

const SERVED = new Set<string>(ROUTES);
// "GET /api/pages/:id" → "GET /api/pages/[^/]+": one segment per parameter.
const PARAMETERISED = ROUTES.filter((r) => r.includes("/:")).map((r) => new RegExp(`^${r.replace(/:[^/]+/g, "[^/]+")}$`));

export function servedLocally(method: string, pathname: string): boolean {
  const route = `${method.toUpperCase()} ${pathname.replace(/\/+$/, "") || "/"}`;
  return SERVED.has(route) || PARAMETERISED.some((pattern) => pattern.test(route));
}

export function localFilesOnlyFetch(apiBase: string, inner: FetchLike): FetchLike {
  if (!apiBase.startsWith("app://")) return inner;
  return (input, init) => {
    if (servedLocally(init?.method ?? "GET", new URL(input, apiBase).pathname)) return inner(input, init);
    return Promise.resolve(new Response('{"error":"not_served"}', { status: 404, headers: { "content-type": "application/json" } }));
  };
}
