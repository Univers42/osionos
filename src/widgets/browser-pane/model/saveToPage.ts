/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   saveToPage.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// "Save to page" (ADR 0111): the web tab's site, as a bookmark at the end of the page beside it.
// The card is built from what the tab already knows; no request is made to the site.
import { createLinkBlock } from "@/entities/block/model/linkBlocks";
import type { Block } from "@/entities/block/model/types";
import { displayHost, parseEmbedSnapshot, safeHttpUrl } from "@/shared/lib/embed";
import { isPreviewAddress } from "@/shared/lib/webTab";
import type { WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";

export interface SaveDeps {
  lastBlockId: (pageId: string) => string;
  insertBlock: (pageId: string, afterBlockId: string, block: Block) => void;
  hasBlock: (pageId: string, blockId: string) => boolean;
  notify: (kind: "success" | "error", title: string, description?: string) => void;
  now: () => Date;
}

export interface SaveTarget { pageId: string; title: string }
export interface SavedSite { url: string; title: string }

export function siteBookmark(site: SavedSite, now: Date): Block | null {
  const url = safeHttpUrl(site.url);
  if (url === "") return null;
  const snapshot = parseEmbedSnapshot({
    url, kind: "link", provider: null, title: site.title, description: "", siteName: displayHost(url),
    image: "", favicon: "", player: null, media: null, frameable: null, resolvedAt: now.toISOString(),
  });
  return createLinkBlock("bookmark", url, snapshot ?? undefined);
}

/** True once the bookmark is in the page. The store refuses a page the user may not edit
 *  without saying so, so the block is looked for rather than assumed. */
export function saveToPage(target: SaveTarget, site: SavedSite, deps: SaveDeps): boolean {
  const block = siteBookmark(site, deps.now());
  if (!block) return false;
  deps.insertBlock(target.pageId, deps.lastBlockId(target.pageId), block);
  if (!deps.hasBlock(target.pageId, block.id)) {
    deps.notify("error", "Not saved", `${target.title || "That page"} cannot be edited.`);
    return false;
  }
  deps.notify("success", `Saved to ${target.title || "the page"}`, displayHost(block.content));
  return true;
}

export function saveDisabledReason(target: WorkspaceTab | null, url: string): string | null {
  if (isPreviewAddress(url)) return "A preview of a file on this computer cannot be saved to a page";
  if (!target) return "Open a page beside this web tab to save to it";
  return safeHttpUrl(url) === "" ? "Only http and https pages can be saved" : null;
}
