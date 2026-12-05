/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   renamePage.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Renaming a page from anywhere but the title editor: the name must survive the sandbox
// materializer (validateName), and a refusal is shown, never swallowed.

import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { validateName } from "@/features/ide/model/workspacePath";
import { usePageStore } from "@/store/usePageStore";

/** Rename a page; on a refused name shows an error toast. Returns whether the rename was stored. */
export function renamePageTitle(pageId: string, name: string): boolean {
  try {
    usePageStore.getState().updatePageTitle(pageId, validateName(name));
    return true;
  } catch (error) {
    useToastStore.getState().push({
      kind: "error",
      title: "Could not rename page",
      description: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}
