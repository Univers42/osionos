/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   webSearchActions.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's Search the web row wired to the chosen engine (ADR 0109). The row says what
// will happen; these only do it and say, in one line, when it could not be done.
import { allowSearchTemplate, currentWebSearch, searchEngineHost } from "@/shared/lib/webTab";
import { openWebSearch } from "@/widgets/workspace-grid/model/webTabActions";
import { useToastStore } from "@osionos/ui/primitives/useToastStore";

import type { WebSearchActions } from "./fallbacks";

export const WEB_SEARCH_ACTIONS: WebSearchActions = {
  offer: currentWebSearch,
  search: (text) => {
    if (openWebSearch(text)) return;
    useToastStore.getState().push({ kind: "error", title: "The web search engine could not take these words. Choose another one in Web search engine." });
  },
  allow: (template) => {
    allowSearchTemplate(template);
    useToastStore.getState().push({ kind: "success", title: `Web search with ${searchEngineHost(template)} is allowed on this device. Search again to send your words.` });
  },
};
