/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   saveToPageDeps.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The page store and toasts behind "Save to page", apart from saveToPage.ts so its rules are
// tested without the store.
import { useToastStore } from "@osionos/ui/primitives/useToastStore";

import { usePageStore } from "@/store/usePageStore";

import type { SaveDeps } from "./saveToPage";

// An unknown block id appends at the end, so a page with no blocks takes "".
export const pageStoreSaveDeps = (): SaveDeps => ({
  lastBlockId: (pageId) => usePageStore.getState().pageById(pageId)?.content?.at(-1)?.id ?? "",
  insertBlock: (pageId, afterBlockId, block) => usePageStore.getState().insertBlock(pageId, afterBlockId, block),
  hasBlock: (pageId, blockId) => Boolean(usePageStore.getState().pageById(pageId)?.content?.some((block) => block.id === blockId)),
  notify: (kind, title, description) => useToastStore.getState().push({ kind, title, ...(description ? { description } : {}) }),
  now: () => new Date(),
});
