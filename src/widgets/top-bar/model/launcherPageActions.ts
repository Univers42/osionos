/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherPageActions.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// What the launcher's page actions do, wired to the stores. Each reuses the
// primitive the rest of the app uses for the same act.

import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { isFavoritesEnabled } from "@/shared/config/featureFlags";
import { renamePageTitle } from "@/features/page-management/model/renamePage";
import { copyPageLink } from "@/services/page-actions";
import { useFavoritesStore } from "@/store/favorites/favoritesStore";
import { usePageStore } from "@/store/usePageStore";
import { openPageToSide } from "@/widgets/workspace-grid/model/pageToTab";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import type { PageActionDeps } from "./launcher/actions";

const pageById = (pageId: string) => usePageStore.getState().pageById(pageId);

export const LAUNCHER_PAGE_ACTIONS: PageActionDeps = {
  isLoaded: (pageId) => pageById(pageId) !== undefined,
  openInSplit: (pageId) => {
    const page = pageById(pageId);
    if (page) openPageToSide(useWorkspaceLayout.getState(), page);
  },
  copyLink: (pageId) => copyPageLink(pageId, pageById(pageId)?.workspaceId),
  rename: (pageId, title) => void renamePageTitle(pageId, title),
  canFavourite: isFavoritesEnabled,
  isFavourite: (pageId) => useFavoritesStore.getState().isFavorite(pageId),
  toggleFavourite: (pageId) => void useFavoritesStore.getState().toggle(pageId),
  notify: (toast) => useToastStore.getState().push(toast),
};
