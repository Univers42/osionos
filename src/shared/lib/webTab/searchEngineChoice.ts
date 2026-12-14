/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   searchEngineChoice.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The engine this session searches with (ADR 0110), set from the launcher prefs when they load
// and when the owner saves the setting. The allowance of custom templates is kept per account
// on this device only (BD9).
import { getCurrentPageAccessContext } from "@/shared/lib/auth/pageAccess";

import { createSearchAllowance } from "./searchAllowance";
import { webSearchOffer, type WebSearchOffer } from "./searchEngines";
import { DEFAULT_SEARCH_TEMPLATE, isSearchTemplate } from "./searchTemplate";

const currentUserId = (): string => getCurrentPageAccessContext()?.userId ?? "signed-out";

// The choice belongs to the account that made it: after a switch of account on this page the
// next account gets the default until its own prefs load and choose again.
let chosen = { userId: "", template: DEFAULT_SEARCH_TEMPLATE };

/** `userId` is the account whose prefs named `template`; a load that ends after a switch of
 *  account then binds the engine to the account it was read for. */
export function chooseSearchEngine(template: string | undefined, userId: string = currentUserId()): void {
  const usable = template !== undefined && isSearchTemplate(template) ? template : DEFAULT_SEARCH_TEMPLATE;
  chosen = { userId, template: usable };
}

export const chosenSearchEngine = (): string => (chosen.userId === currentUserId() ? chosen.template : DEFAULT_SEARCH_TEMPLATE);

function allowance() {
  return createSearchAllowance(globalThis.localStorage ?? null, `osionos:launcher:search-allowed:${currentUserId()}`);
}

export const currentWebSearch = (): WebSearchOffer => webSearchOffer(chosenSearchEngine(), allowance().isAllowed);

export const allowSearchTemplate = (template: string): void => allowance().allow(template);

// Caveat: words typed in a web tab's own address field have no row to ask on, so a synced custom
// engine not yet allowed here is passed over for the default until the launcher row allows it.
export function typedSearchTemplate(): string {
  const offer = currentWebSearch();
  return offer.needsAllow ? DEFAULT_SEARCH_TEMPLATE : offer.template;
}
