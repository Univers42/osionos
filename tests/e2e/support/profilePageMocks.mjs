/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   profilePageMocks.mjs                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/23 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/23 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Shared setup for the profile-page specs: a bridge origin for the offline build, a seeded
// session token, the mocked profile reads, and opening a profile from the command palette.

import { expect } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { isPhoneWidth } from "./phoneNav.mjs";
import { openLauncher } from "./launcher.mjs";

export const OTHER = { id: "user-456", username: "bob" };

export const profileBody = (id, username, name, extra = {}) => ({
  userId: id, name, avatar: null, role: "Member", workspaceId: "ws-1",
  lastSeenAt: new Date().toISOString(), online: false, username, ...extra,
});

export const BOB_PUBLIC = {
  userId: OTHER.id, username: OTHER.username, displayName: "Bob Jones",
  pronouns: "he/him", company: "Design Co", location: "New York, NY",
  website: "https://bob.example.com/about", links: ["https://dribbble.com/bob"],
  timezone: "America/New_York", orcid: "0000-0002-1825-0097", patreon: "bobdraws",
  avatarUrl: null, bannerUrl: null,
};

// The offline build has no bridge origin, so api.get throws before fetching.
export async function giveTheAppABridgeOrigin(page, origin) {
  await mockPageCreate(page);
  await recordErrorToasts(page);
  // The rail's invite check reads the roster (23f4723af). Unrouted, the dev server at this origin
  // answers index.html and the roster raises a parse-error toast; a bridge that lacks the route
  // answers 404, which the roster reads as "not served" and falls back quietly.
  await page.route("**/api/workspaces/*/members", (route) => route.fulfill({ status: 404, json: { message: "not served" } }));
  await page.route("**/src/shared/api/client.ts", async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    const patched = source.replace(/("VITE_API_URL":\s*)""/, `$1"${origin}"`);
    await route.fulfill({ response, body: patched });
  });
}

// openFreshPage clicks "New page" on purpose, and the page API is not served by the dev server,
// so the app answered 404 and raised an error toast over every shot. The profile view itself
// never creates a page on open (only the README prompt does, on a click).
export async function mockPageCreate(page) {
  await page.route("**/api/pages", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON() ?? {};
    const now = new Date().toISOString();
    return route.fulfill({ json: { id: `e2e-page-${Date.now()}`, content: [], createdAt: now, updatedAt: now, ...body } });
  });
}

// Error toasts speak assertively (ToastViewport) and fade on their own, so a check at the end
// would miss one raised earlier: the observer records every one that ever appeared.
async function recordErrorToasts(page) {
  await page.addInitScript(() => {
    globalThis.__errorToasts = [];
    const note = () => document.querySelectorAll('[role="status"][aria-live="assertive"]')
      .forEach((el) => { const text = el.textContent ?? ""; if (!globalThis.__errorToasts.includes(text)) globalThis.__errorToasts.push(text); });
    new MutationObserver(note).observe(document, { childList: true, subtree: true });
  });
}

export async function expectNoErrorToast(page) {
  await expect(page.locator('[role="status"][aria-live="assertive"]')).toHaveCount(0);
  expect(await page.evaluate(() => globalThis.__errorToasts)).toEqual([]);
}

export async function seedSession(page) {
  return page.evaluate(() => {
    const store = globalThis.__playgroundUserStore;
    const state = store.getState();
    const sessions = { ...state.sessions };
    const mine = state.activeUserId || Object.keys(sessions)[0];
    sessions[mine] = { ...sessions[mine], accessToken: "e2e.profile.token" };
    store.setState({ sessions });
    return mine;
  });
}

export async function mockApi(page, { id, username, name, publicBody, profileExtra }, accountCalls = []) {
  await page.route(`**/api/profile/${id}`, (route) =>
    route.fulfill({ json: profileBody(id, username, name, profileExtra) }));
  await page.route(`**/api/users/${username}`, (route) =>
    publicBody ? route.fulfill({ json: publicBody }) : route.fulfill({ status: 500, body: "x" }));
  await page.route("**/api/account/**", (route) => { accountCalls.push(route.request().url()); route.fulfill({ status: 403, body: "{}" }); });
  await page.route("**/api/directory/search**", (route) =>
    route.fulfill({ json: { people: [{ id, name, username, avatar: null, headline: null, online: false }] } }));
}

// Bob's profile reads, for a `stubBridge` responder; undefined for anything else.
export function answerProfileReads(url) {
  if (url.pathname === `/api/profile/${OTHER.id}`) return { json: profileBody(OTHER.id, OTHER.username, "Bob Jones") };
  if (url.pathname === `/api/users/${OTHER.username}`) return { json: BOB_PUBLIC };
  if (url.pathname !== "/api/directory/search") return undefined;
  return { json: { people: [{ id: OTHER.id, name: "Bob Jones", username: OTHER.username, avatar: null, headline: null, online: false }] } };
}

export async function openProfileFromPalette(page, name) {
  if (isPhoneWidth(page)) await page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "Search" }).click();
  const box = await openLauncher(page);
  await box.fill(`user:${name}`);
  // The L5 fallback rows (Ask, Create page) echo the typed `user:<name>` and list first; pick the person row.
  await page.getByRole("option").filter({ hasText: name, hasNotText: "user:" }).first().click();
}

export async function openProfile(page, baseURL, name) {
  await giveTheAppABridgeOrigin(page, new URL(baseURL).origin);
  await openFreshPage(page, baseURL);
  const mine = await seedSession(page);
  await openProfileFromPalette(page, name);
  return mine;
}

export const heading = (page, name) => page.getByRole("heading", { name, exact: true });

const json = (route, status, body, headers = {}) => route.fulfill({ status, headers, json: body });

// A stateful account backend: the profile row (version, If-Match, 412), the status endpoint and
// the public card that reads both, so a reload shows what was saved. `failStatus`,
// `failProfile` and `conflictNext` switch the failures on; `calls` records every write.
export function accountBackend(id, username, seed = {}) {
  const backend = {
    row: {
      userId: id, displayName: "Me Myself", username, pronouns: null, headline: null, bio: null, location: null,
      company: null, website: null, links: [], timezone: null, orcid: null, patreon: null, avatarUrl: null,
      bannerUrl: null, directoryOptOut: false, profession: null, readmePageId: null, version: 1,
      createdAt: null, updatedAt: null, ...seed,
    },
    status: null,
    failStatus: false,
    failProfile: false,
    conflictNext: null,
    calls: { profile: [], status: [] },
  };
  backend.card = () => ({
    userId: id, username, displayName: backend.row.displayName, pronouns: backend.row.pronouns, headline: backend.row.headline,
    bio: backend.row.bio, company: backend.row.company, location: backend.row.location, website: backend.row.website,
    links: backend.row.links, timezone: backend.row.timezone, orcid: null, patreon: null, avatarUrl: null, bannerUrl: null,
    status: backend.status,
  });
  return backend;
}

async function answerProfile(route, backend) {
  const request = route.request();
  if (request.method() === "GET") return json(route, 200, backend.row, { etag: `"${backend.row.version}"` });
  const patch = request.postDataJSON();
  backend.calls.profile.push({ patch, ifMatch: request.headers()["if-match"] });
  if (backend.failProfile) return json(route, 500, { message: "boom" });
  if (backend.conflictNext) {
    const server = { ...backend.row, ...backend.conflictNext, version: backend.row.version + 1 };
    backend.conflictNext = null;
    backend.row = server;
    return json(route, 412, { profile: server, version: server.version });
  }
  backend.row = { ...backend.row, ...patch, version: backend.row.version + 1 };
  return json(route, 200, backend.row, { etag: `"${backend.row.version}"` });
}

async function answerStatus(route, backend) {
  const body = route.request().postDataJSON();
  backend.calls.status.push(body);
  if (backend.failStatus) return json(route, 500, { message: "boom" });
  backend.status = body.emoji || body.text || body.busy ? body : null;
  return json(route, 200, backend.status);
}

export async function mockAccountBackend(page, backend, username) {
  await page.route("**/api/account/profile", (route) => answerProfile(route, backend));
  await page.route("**/api/account/profile/status", (route) => answerStatus(route, backend));
  await page.route(`**/api/users/${username}`, (route) => json(route, 200, backend.card()));
}
