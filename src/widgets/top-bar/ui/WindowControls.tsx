/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   WindowControls.tsx                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useRef, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import { cx } from "@osionos/ui/shared/classNames";
import { hasNativeWindowButtons, isDesktop, placeNativeWindowButtons, watchFullScreen, watchMaximized, windowControls } from "../model/desktop";

const BASE = "inline-flex h-7 w-11 items-center justify-center text-[var(--osio-fg-muted)] transition-colors hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)] focus-visible:outline-none";

/** macOS draws its own close / minimize / zoom buttons over the bar's left end: this keeps that
 *  corner empty and keeps the buttons centered in the bar, re-measured when a theme changes the
 *  bar's height and when zoom changes the page (a zoom resizes the viewport, so it fires resize).
 *  In full screen the system hides them, so the space closes. */
export const NativeWindowButtonsInset: React.FC = () => {
  const [fullScreen, setFullScreen] = useState(false);
  const [width, setWidth] = useState(72);
  const corner = useRef<HTMLDivElement>(null);
  useEffect(() => watchFullScreen(setFullScreen), []);
  const shown = hasNativeWindowButtons() && !fullScreen;
  useEffect(() => {
    const bar = corner.current?.parentElement;
    if (!shown || !bar) return;
    const place = () => setWidth(placeNativeWindowButtons(bar.getBoundingClientRect().height));
    place();
    const observer = new ResizeObserver(place);
    observer.observe(bar);
    window.addEventListener("resize", place);
    return () => { observer.disconnect(); window.removeEventListener("resize", place); };
  }, [shown]);
  if (!shown) return null;
  return <div ref={corner} data-testid="native-window-buttons-inset" aria-hidden className="shrink-0" style={{ width }} />;
};

/** Minimize / maximize / close — rendered only inside a desktop shell that draws none itself. */
export const WindowControls: React.FC = () => {
  const controls = isDesktop() && !hasNativeWindowButtons() ? windowControls() : null;
  const [maximized, setMaximized] = useState(false);
  useEffect(() => watchMaximized(setMaximized), []);
  if (!controls) return null;
  // no-drag keeps these clickable inside the draggable titlebar region (desktop).
  return (
    <div className="flex items-center" style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}>
      <button type="button" aria-label="Minimize window" className={BASE} onClick={controls.minimize}>
        <Minus size={16} aria-hidden />
      </button>
      <button type="button" aria-label={maximized ? "Restore window" : "Maximize window"} title={maximized ? "Restore" : "Maximize"} className={BASE} onClick={controls.toggleMaximize}>
        {maximized ? <Copy size={12} className="-scale-x-100" aria-hidden /> : <Square size={12} aria-hidden />}
      </button>
      <button
        type="button"
        aria-label="Close window"
        className={cx(BASE, "hover:bg-[var(--osio-danger)] hover:text-[var(--osio-danger-fg)]")}
        onClick={controls.close}
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  );
};
