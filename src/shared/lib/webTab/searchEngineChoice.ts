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

// The engine this session searches with (ADR 0109), set from the launcher prefs when they load
// and when the owner saves the setting. The allowance of custom templates is kept per account
// on this device only (BD9).
import { getCurrentPageAccessContext } from "@/shared/lib/auth/pageAccess";

import { createSearchAllowance } from "./searchAllowance";
import { webSearchOffer, type WebSearchOffer } from "./searchEngines";
import { DEFAULT_SEARCH_TEMPLATE, isSearchTemplate } from "./searchTemplate";

let chosen = DEFAULT_SEARCH_TEMPLATE;

export function chooseSearchEngine(template: string | undefined): void {
  chosen = template !== undefined && isSearchTemplate(template) ? template : DEFAULT_SEARCH_TEMPLATE;
}

export const chosenSearchEngine = (): string => chosen;

function allowance() {
  const userId = getCurrentPageAccessContext()?.userId ?? "signed-out";
  return createSearchAllowance(globalThis.localStorage ?? null, `osionos:launcher:search-allowed:${userId}`);
}

export const currentWebSearch = (): WebSearchOffer => webSearchOffer(chosen, allowance().isAllowed);

export const allowSearchTemplate = (template: string): void => allowance().allow(template);

// Caveat: words typed in a web tab's own address field have no row to ask on, so a synced custom
// engine not yet allowed here is passed over for the default until the launcher row allows it.
export function typedSearchTemplate(): string {
  const offer = currentWebSearch();
  return offer.needsAllow ? DEFAULT_SEARCH_TEMPLATE : offer.template;
}
