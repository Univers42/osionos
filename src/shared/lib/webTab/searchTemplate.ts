/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   searchTemplate.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// ADR 0109 BD7: a search template turns typed text that is not an address into a web-tab URL.
import { MAX_URL, hasUnsafeText, normalizeBrowserUrl, parseUrl } from "./browserUrl";
import { isPrivateAddress } from "./privateAddress";

const QUERY = "{query}";
export const DEFAULT_SEARCH_TEMPLATE = "https://duckduckgo.com/?q={query}";

function isSafeSearchUrl(parsed: URL | null): parsed is URL {
  return parsed !== null && parsed.protocol === "https:" && parsed.hostname !== "" && parsed.username === ""
    && parsed.password === "" && !isPrivateAddress(parsed.hostname);
}

export function isSearchTemplate(template: string): boolean {
  if (template.length > MAX_URL || !template.includes(QUERY)) return false;
  if (!/^https:\/\//iu.test(template) || hasUnsafeText(template)) return false;
  const authority = /^https:\/\/([^/?#]*)/iu.exec(template)?.[1] ?? "";
  if (authority.includes("{") || authority.includes("}")) return false;
  return isSafeSearchUrl(parseUrl(template.split(QUERY).join("q")));
}

// The query is percent-encoded once and every {query} replaced in a single split, so a query that
// itself holds "{query}" (encoded to %7Bquery%7D) is never expanded again.
export function fillSearchTemplate(template: string, query: string): string | null {
  if (!isSearchTemplate(template)) return null;
  const filled = parseUrl(template.split(QUERY).join(encodeURIComponent(query)));
  return isSafeSearchUrl(filled) && filled.href.length <= MAX_URL ? filled.href : null;
}

/** What typed text opens: the address it is, else a search for it; null for blank text. */
export function addressOrSearch(input: string, template = DEFAULT_SEARCH_TEMPLATE): string | null {
  const text = input.trim();
  if (text === "") return null;
  return normalizeBrowserUrl(text) ?? fillSearchTemplate(template, text);
}
