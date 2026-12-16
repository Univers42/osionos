/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   TabDropSlot.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 23:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 23:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useState } from "react";

type Travel = "forward" | "back";

/**
 * The mark where a dragged tab will land, `edge` pixels into its strip (scroll coordinates).
 * It names which way it last travelled, in the same render that moves it, so tab-drag.css can
 * send its leading edge ahead and let the other one follow. The real strip and the settings
 * sample both draw this one.
 */
export const TabDropSlot: React.FC<{ edge: number }> = ({ edge }) => {
  const [last, setLast] = useState<{ edge: number; travel: Travel | undefined }>({ edge, travel: undefined });
  // Adjusting state while rendering: React runs the render again before it commits.
  const next = last.edge === edge ? last : { edge, travel: edge > last.edge ? "forward" as const : "back" as const };
  if (next !== last) setLast(next);
  return <div className="osio-tab-slot" aria-hidden="true" data-slot-travel={next.travel} style={{ "--osio-slot-at": `${edge}px` } as React.CSSProperties} />;
};
