/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   webTabNeighbours.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The page a web tab saves to (ADR 0111): a page tab shown in another pane of the grid, the
// one the user focused last. The grid keeps no focus history, so a watch records it here.
import { activeTabOf, collectPanes, type LayoutNode, type WorkspaceTab } from "./layoutTree";
import { useWorkspaceLayout } from "./workspaceLayout";

const MAX_RECENT = 16;
let recent: readonly string[] = [];
let stopWatch: (() => void) | null = null;

/** Most recent first, without repeats, bounded: older entries can only lose a tie. */
export function notePageFocus(order: readonly string[], tabId: string): string[] {
  return [tabId, ...order.filter((id) => id !== tabId)].slice(0, MAX_RECENT);
}

export const recentPageTabIds = (): readonly string[] => recent;

function noteFocused(root: LayoutNode, paneId: string): void {
  const tab = activeTabOf(root, paneId);
  if (tab?.kind === "page" && recent[0] !== tab.tabId) recent = notePageFocus(recent, tab.tabId);
}

/** Started by the first web tab opened or mounted; it lives as long as the page.
 *  Caveat: focus before the watch started is unknown; those page tabs rank by layout order. */
export function ensurePageFocusWatch(): void {
  if (stopWatch) return;
  const now = useWorkspaceLayout.getState();
  noteFocused(now.root, now.activePaneId);
  stopWatch = useWorkspaceLayout.subscribe((state) => noteFocused(state.root, state.activePaneId));
}

/** The page tab shown in a pane other than the web tab's, focused last; unfocused ones rank
 *  left to right. A page behind another tab in its pane is not beside the web tab. */
export function neighbourPageTab(root: LayoutNode, webPaneId: string, order: readonly string[]): WorkspaceTab | null {
  const rank = (tab: WorkspaceTab) => { const at = order.indexOf(tab.tabId); return at === -1 ? MAX_RECENT : at; };
  const shown = collectPanes(root).filter((pane) => pane.id !== webPaneId).map((pane) => activeTabOf(root, pane.id));
  const pages = shown.filter((tab): tab is WorkspaceTab => tab?.kind === "page");
  return pages.reduce<WorkspaceTab | null>((best, tab) => (best === null || rank(tab) < rank(best) ? tab : best), null);
}
