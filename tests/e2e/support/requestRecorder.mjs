/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   requestRecorder.mjs                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// What the launcher sends: PM16 and LC20 prove a handoff carries the typed text
// nowhere but the composer.

import { giveTheAppABridgeOrigin } from "./bridgeSession.mjs";
import { mockPageCreate } from "./profilePageMocks.mjs";

// The bar waits this long after the last key before it searches (src/widgets/top-bar/model/usePaletteResults.ts).
export const DEBOUNCE_MS = 180;
// Caveat: a request that is NOT sent can only be waited for. Three debounces covers the
// bar's own timer; a search that started later than that would be missed by these checks.
export const quietFor = (page) => page.waitForTimeout(DEBOUNCE_MS * 3);

/** Sends the bar's searches to the dev server, answers them empty, and returns a live list
 *  of the paths of every request whose URL or body carries `token`. */
export async function recordRequestsCarrying(page, baseURL, token) {
  await giveTheAppABridgeOrigin(page, new URL(baseURL).origin);
  await mockPageCreate(page);
  await page.route("**/api/pages/search**", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/directory/search**", (route) => route.fulfill({ json: { people: [] } }));
  await page.route("**/api/chat/search**", (route) => route.fulfill({ json: { hits: [] } }));
  const carried = [];
  page.on("request", (request) => {
    if (`${request.url()} ${request.postData() ?? ""}`.includes(token)) carried.push(new URL(request.url()).pathname);
  });
  return carried;
}
