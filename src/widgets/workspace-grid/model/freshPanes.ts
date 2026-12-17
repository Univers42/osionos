/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   freshPanes.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/27 23:30:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/11/27 23:30:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Panes a drop or a split just made, so their PaneView enters once: a pane a drop made fades in
// under the card that travels into it (dropGhost.ts), a pane a split made grows in. Kept outside
// the persisted layout: a pane restored from storage or rebuilt by a reload must not animate.
export type FreshPaneKind = "drop" | "split";

const freshPanes = new Map<string, FreshPaneKind>();

export const markFreshPane = (paneId: string, kind: FreshPaneKind = "split") => {
  freshPanes.set(paneId, kind);
};

/** How a pane was just made, or undefined for a pane that already existed. */
export const freshPaneKind = (paneId: string): FreshPaneKind | undefined => freshPanes.get(paneId);

export const forgetFreshPane = (paneId: string) => {
  freshPanes.delete(paneId);
};
