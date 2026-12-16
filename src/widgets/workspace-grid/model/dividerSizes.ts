/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   dividerSizes.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 23:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 23:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/** The sizes one divider drag gave a split, in percent, one per child. */
export interface SplitSizes {
  splitId: string;
  sizes: readonly number[];
}

/** No pane is dragged narrower or shorter than this share of its split. */
export const MIN_PANE_PERCENT = 8;

/**
 * A split's sizes after the divider below child `index` moved by `deltaPercent` from where the
 * drag started. Null when either neighbour would fall under the minimum: the divider stops there
 * and the drag keeps the last sizes it reached.
 */
export function movedSizes(start: readonly number[], index: number, deltaPercent: number): number[] | null {
  const before = start[index] + deltaPercent;
  const after = start[index + 1] - deltaPercent;
  if (!(before >= MIN_PANE_PERCENT && after >= MIN_PANE_PERCENT)) return null;
  const sizes = [...start];
  sizes[index] = before;
  sizes[index + 1] = after;
  return sizes;
}
