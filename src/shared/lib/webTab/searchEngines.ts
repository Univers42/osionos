/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   searchEngines.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0110: the engine the web search row and the address bar use. Five fixed engines, or a
// custom template that passes BD7. A custom template that reached this device by sync is not
// used until its owner saw its host here once (BD9); the fixed five never ask.
import { displayHost } from "@/shared/lib/embed";

import { DEFAULT_SEARCH_TEMPLATE, isSearchTemplate } from "./searchTemplate";

export interface SearchEngine {
  readonly id: string;
  readonly name: string;
  readonly template: string;
}

export const SEARCH_ENGINES: readonly SearchEngine[] = [
  { id: "duckduckgo", name: "DuckDuckGo", template: DEFAULT_SEARCH_TEMPLATE },
  { id: "google", name: "Google", template: "https://www.google.com/search?q={query}" },
  { id: "bing", name: "Bing", template: "https://www.bing.com/search?q={query}" },
  { id: "brave", name: "Brave", template: "https://search.brave.com/search?q={query}" },
  { id: "startpage", name: "Startpage", template: "https://www.startpage.com/sp/search?query={query}" },
];

export const isFixedSearchEngine = (template: string): boolean => SEARCH_ENGINES.some((engine) => engine.template === template);

export const searchEngineHost = (template: string): string => displayHost(template.split("{query}").join("q"));

export interface WebSearchOffer {
  readonly template: string;
  readonly host: string;
  readonly needsAllow: boolean;
}

/** What the search row offers: the chosen engine, or the default when the stored one is unusable. */
export function webSearchOffer(template: string, isAllowed: (template: string) => boolean): WebSearchOffer {
  const usable = isSearchTemplate(template) ? template : DEFAULT_SEARCH_TEMPLATE;
  return { template: usable, host: searchEngineHost(usable), needsAllow: !isFixedSearchEngine(usable) && !isAllowed(usable) };
}
