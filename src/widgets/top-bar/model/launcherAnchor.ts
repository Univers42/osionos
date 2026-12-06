/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherAnchor.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Where the launcher sits when it opens in place (ADR 0012): the top-bar field
// grows from its own centre, stops at the menubar and the viewport edge, and the
// 40 px input row stays vertically centred on the field.

export interface Box { left: number; top: number; width: number; height: number }

export interface AnchorInput {
  field: Box;
  viewportWidth: number;
  /** Right edge of the menubar: the grown field never covers it. */
  leftBound: number;
}

const MAX_WIDTH = 680;
const MARGIN = 8;
const ROW_HEIGHT = 40;

export function anchorBox({ field, viewportWidth, leftBound }: AnchorInput): Omit<Box, "height"> {
  const minLeft = Math.min(field.left, leftBound + MARGIN);
  const maxRight = Math.max(field.left + field.width, viewportWidth - MARGIN);
  const width = Math.max(field.width, Math.min(MAX_WIDTH, maxRight - minLeft));
  const centred = field.left + field.width / 2 - width / 2;
  const left = Math.max(minLeft, Math.min(centred, maxRight - width));
  return { left, top: field.top + field.height / 2 - ROW_HEIGHT / 2, width };
}
