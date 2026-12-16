/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   NativePageSlot.tsx                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The desktop web tab's placeholder: the native view is drawn over this box wherever it is
// visible, and taken away (place null) while it is covered, hidden or unmounted (ADR 0111 BD12).
import React, { useEffect, useRef } from "react";

import { watchNativeViewSlot } from "@/shared/lib/dom/nativeViewSlot";
import type { BrowserBackend } from "@/shared/lib/webTab";

export interface NativePageSlotProps {
  tabId: string;
  title: string;
  backend: Pick<BrowserBackend, "place" | "act">;
  /** An app's last picture: what the box shows while its view is taken away (an overlay over it). */
  picture?: string | null;
}

/** Focusable so Tab reaches the page after the toolbar: focusing the box hands focus to the view. */
export const NativePageSlot: React.FC<NativePageSlotProps> = ({ tabId, title, backend, picture = null }) => {
  const slotRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const slot = slotRef.current;
    if (!slot) return undefined;
    return watchNativeViewSlot(slot, (rect) => backend.place(tabId, rect));
  }, [backend, tabId]);
  return (
    <div ref={slotRef} tabIndex={0} role="region" aria-label={title ? `Page: ${title}` : "Page"} data-native-view-slot
      onFocus={() => backend.act(tabId, "focus")} className="h-full w-full bg-[var(--osio-bg-page)] bg-cover bg-left-top bg-no-repeat focus-visible:outline-none"
      style={picture ? { backgroundImage: `url("${picture}")` } : undefined} />
  );
};
