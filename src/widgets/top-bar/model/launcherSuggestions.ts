/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherSuggestions.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// What the launcher shows for an empty query: the pinned favourites, then the
// recently opened pages. No ranking here — frecency is L2's.

export interface SuggestionPage {
  workspaceId: string;
  title?: string;
  icon?: string;
  archivedAt?: string | null;
}

export interface SuggestionInput {
  favouriteIds: readonly string[];
  recents: readonly { id: string; workspaceId: string }[];
  workspaceId: string;
  pageById: (id: string) => SuggestionPage | undefined;
  limit?: number;
}

export interface Suggestion {
  id: string;
  title: string;
  icon?: string;
  section: "Favourites" | "Recent";
}

/** Favourites carry no workspace, so a page is kept only when it resolves now, in the
 *  active workspace, unarchived; titles and icons are read live, never from the recent entry. */
export function pickSuggestions({ favouriteIds, recents, workspaceId, pageById, limit = 12 }: SuggestionInput): Suggestion[] {
  const seen = new Set<string>();
  const rows: Suggestion[] = [];
  const candidates = [
    ...favouriteIds.map((id) => ({ id, section: "Favourites" as const })),
    ...recents.filter((recent) => recent.workspaceId === workspaceId).map(({ id }) => ({ id, section: "Recent" as const })),
  ];
  for (const { id, section } of candidates) {
    if (rows.length >= limit) break;
    const page = pageById(id);
    if (seen.has(id) || !page || page.workspaceId !== workspaceId || page.archivedAt) continue;
    seen.add(id);
    rows.push({ id, title: page.title || "Untitled", icon: page.icon, section });
  }
  return rows;
}
