/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   client.ts                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/04/03 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/09/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * App-side binding for `@osionos/http-gate`.
 *
 * The transport mechanism (bounded concurrency, in-flight GET de-duplication,
 * the error envelope) lives in the package. What stays here is the part that is
 * genuinely osionos policy and cannot travel:
 *
 *   - where the bridge lives   → `VITE_API_URL`
 *   - which token a call uses  → the `__playgroundUserStore` global
 *
 * Consumers keep importing `api` / `API_BASE` / `getActivePageJwt` from this
 * module exactly as before; only the implementation moved.
 */

import { ApiError, createHttpClient } from '@osionos/http-gate';
import { connectivityAwareFetch, useConnectivityStore } from './connectivity';
import { networkRetryFetch } from './networkRetry';
import { refreshAwareFetch } from './sessionRefreshAware';
import { revocationAwareFetch } from './sessionRevocation';
import { stepUpFirstFetch } from './stepUpFirst';
import { sudoRequiredAwareFetch } from './sudoRequired';
import { localFilesOnlyFetch } from './localFilesRoutes';
import { BRAND } from "@/shared/config/brand";

export { ApiError };
export type { ApiErrorBody } from '@osionos/http-gate';

// `import.meta.env` is Vite's; under plain node (the canvas tests) it is not
// there at all, and reading a property of it would throw on import.
export const API_BASE = (((import.meta.env ?? {}) as Record<string, string>)['VITE_API_URL'] ?? '').trim();
/** The files-only Local edition (groot ADR 0092): one owner, pages as files on this computer. */
export const IS_LOCAL_FILES_EDITION = API_BASE.startsWith('app://');

/**
 * The user store publishes itself on `globalThis` as a decoupling seam (it is
 * also read by the page-access ACL and by vendored realtime/feed code). Reading
 * it here — rather than inside the package — is what keeps the transport
 * reusable: token policy is the app's, not the client's.
 */
function userStore<T>(read: (state: Record<string, unknown>) => T): T | null {
  try {
    const store = (globalThis as unknown as Record<string, unknown>).__playgroundUserStore as
      | { getState: () => Record<string, unknown> }
      | undefined;
    const state = store?.getState();
    return state ? read(state) : null;
  } catch {
    return null;
  }
}

/** The gotrue-audience JWT for the active session, if any. */
export function getActiveJwt(): string | null {
  return userStore((state) => (state.activeJwt as (() => string | null) | undefined)?.() || null);
}

/**
 * The page-audience JWT, falling back to the session JWT. These are distinct
 * tokens — passing the wrong one makes the bridge silently skip the fetch.
 */
export function getActivePageJwt(): string | null {
  return userStore((state) => {
    const pageJwt = (state.activePageJwt as (() => string | null) | undefined)?.();
    return pageJwt || (state.activeJwt as (() => string | null) | undefined)?.() || null;
  });
}

/**
 * The page JWT's `sub`, lower-cased: the user id the bridge's session check answers, so it keys
 * the objectdb topic and tells the caller's own uploads apart. Decoded, never verified.
 */
export function getActivePageUserId(): string | null {
  const segment = getActivePageJwt()?.split('.')[1];
  if (!segment || typeof atob !== 'function') return null;
  try {
    const payload = JSON.parse(atob(segment.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown };
    return typeof payload.sub === 'string' ? payload.sub.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** The id of the workspace in use, when a session has one. */
export function getActiveWorkspaceId(): string | null {
  return userStore((state) => {
    const workspace = (state.activeWorkspace as (() => { _id?: string } | null) | undefined)?.();
    return workspace?._id ?? null;
  });
}

/** Tells the user store a bridge call came back 401 session_revoked, so it drops the session that owned the token. */
export function reportRevokedSession(token: string): void {
  userStore((state) => (state.handleSessionRevoked as ((token: string) => void) | undefined)?.(token));
}

/** The token that replaces `token` after the user store rotated the session that owns it, or null. */
async function refreshOwnerOf(token: string): Promise<string | null> {
  const owner = userStore((state) => Object.values((state.sessions ?? {}) as Record<string, { userId: string; accessToken: string }>)
    .find((session) => session.accessToken === token)?.userId);
  if (!owner) return null;
  await userStore((state) => (state.refreshAccount as ((userId: string) => Promise<unknown>) | undefined)?.(owner));
  return userStore((state) => (state.sessions as Record<string, { accessToken: string }>)[owner]?.accessToken ?? null);
}

const reportBridge = (reachable: boolean) => useConnectivityStore.getState().reportBridge(reachable);

const guardedFetch = localFilesOnlyFetch(API_BASE, sudoRequiredAwareFetch(stepUpFirstFetch(refreshAwareFetch(
  revocationAwareFetch(connectivityAwareFetch(networkRetryFetch((input, init) => fetch(input, init)), reportBridge), reportRevokedSession),
  refreshOwnerOf,
))));

/** Thin fetch wrapper exposing typed GET/POST/PATCH/DELETE helpers. */
export const api = createHttpClient({
  baseUrl: API_BASE,
  maxConcurrent: 6,
  fetchImpl: guardedFetch,
  missingBaseUrlMessage: `This version of ${BRAND.name} is not connected to a server.`,
});

/**
 * Same client, own request gate: a collab publish must not queue behind six
 * slow page/database requests in `api` (each client owns its gate). Used only
 * behind the collab fast-send flag.
 * Caveat: the lane is app-level; on HTTP/1.1 the browser still caps ~6
 * connections per origin, so under saturation a publish can wait in the
 * browser instead. HTTP/2 (the deployed edge) has no such cap.
 */
export const realtimeApi = createHttpClient({
  baseUrl: API_BASE,
  maxConcurrent: 4,
  fetchImpl: guardedFetch,
  missingBaseUrlMessage: `This version of ${BRAND.name} is not connected to a server.`,
});
