/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   WidgetTile.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";

import type { PageEntry } from "@/entities/page";
import { WIDGET_HOLD_NOTE, type WidgetPlan } from "@/features/marketplace/model/appWidget";
import { useHasBeenNearViewport } from "@/shared/lib/dom/useHasBeenNearViewport";
import { FOREIGN_FRAME_NAME } from "@/shared/lib/embed";
import { createLoadGate, type LoadGate } from "@/shared/lib/load-gate/loadGate";

import { openPrivateApp } from "../model/openPrivateApp";

// Ruling apps-os AO58 (RL9): these two strings are the whole of what a widget frame is allowed.
// No `allow=` is ever set, so the frame gets no camera, microphone, location or clipboard.
export const WIDGET_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups";
export const WIDGET_REFERRER_POLICY = "strict-origin-when-cross-origin";

/** AO61: how many widget frames may be loading at the same moment, on the Apps desktop. */
export const WIDGET_LOADS_AT_ONCE = 4;
const desktopGate = createLoadGate(WIDGET_LOADS_AT_ONCE);

/**
 * How long one frame may hold its turn. A cross-origin frame reports no failure, so a widget
 * that never answers would keep the others waiting for ever.
 * Caveat: a widget slower than this gives its turn up while still loading, so more than
 * WIDGET_LOADS_AT_ONCE frames can be loading at once when several are slow. The card then
 * says the widget is not answering; its frame stays, and takes over if it does load.
 */
const TURN_MS = 8000;

type Stage = "waiting" | "loading" | "shown" | "silent";

/** Takes a turn at the gate once `wanted`, and gives it back on load, on time out or on leaving. */
function useFrameStage(wanted: boolean, gate: LoadGate): { stage: Stage; onLoad: () => void } {
  const [stage, setStage] = useState<Stage>("waiting");
  const leave = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (!wanted) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = gate.enter(() => {
      setStage("loading");
      timer = setTimeout(() => {
        setStage((now) => (now === "loading" ? "silent" : now));
        done();
      }, TURN_MS);
    });
    leave.current = () => {
      clearTimeout(timer);
      done();
    };
    return () => leave.current();
  }, [wanted, gate]);
  return {
    stage,
    onLoad: () => {
      setStage("shown");
      leave.current();
    },
  };
}

interface Props {
  app: PageEntry;
  plan: WidgetPlan;
  /** Where "Open as app" goes: the app's own address. */
  href: string;
  /** The card's size in px; the caller owns the grid. */
  width: number;
  height: number;
  /** The line its frame waits in: the Apps desktop's unless the caller keeps another (AO100). */
  gate?: LoadGate;
  /** False where the card may show the widget and nothing more: no link opens the app, so no
   *  click on a card someone else placed starts it or checks it (ruling apps-os AO101). */
  opens?: boolean;
}

const NOTE = "flex h-full flex-col items-center justify-center gap-1 overflow-hidden px-2 text-center text-xs text-osio-fg-muted";
const OPEN = "rounded-md px-1.5 py-0.5 font-medium text-[var(--osio-accent-text)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--osio-accent)]";

/** One app's widget on the Apps desktop: its name and host, and either its frame or the reason
 *  it is not framed here. The card is drawn first; the frame loads once it nears the screen. */
export const WidgetTile: React.FC<Props> = ({ app, plan, href, width, height, gate = desktopGate, opens = true }) => {
  const card = useRef<HTMLElement | null>(null);
  const near = useHasBeenNearViewport(card);
  const framed = plan.kind === "frame";
  const { stage, onLoad } = useFrameStage(framed && near, gate);
  const open = (event: React.MouseEvent) => openPrivateApp(app, href, event);
  const openLink = (label: string, className: string, children: React.ReactNode) => (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={open} aria-label={label} className={className}>{children}</a>
  );
  return (
    <article ref={card} aria-label={`${app.title} widget`} data-widget-stage={framed ? stage : "held"} style={{ width, height }} className="flex shrink-0 flex-col overflow-hidden rounded-xl border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)]">
      <header className="flex h-6 shrink-0 items-center gap-1.5 border-b border-[var(--osio-border-default)] px-2 text-3xs">
        <span className="min-w-0 truncate font-medium text-[var(--osio-fg-default)]">{app.title}</span>
        <span className="min-w-0 flex-1 truncate text-osio-fg-muted">{plan.displayHost}</span>
        {/* A held card says "Open as app" in words below; one link to one place is enough. */}
        {framed && opens ? openLink(`Open ${app.title} as app`, "shrink-0 rounded-sm p-0.5 text-osio-fg-muted hover:text-[var(--osio-fg-default)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--osio-accent)]", <ExternalLink size={12} aria-hidden="true" />) : null}
      </header>
      <div className="relative min-h-0 flex-1">
        {framed && stage !== "waiting" ? (
          <iframe name={FOREIGN_FRAME_NAME} src={plan.src} title={`${app.title} widget`} sandbox={WIDGET_SANDBOX} referrerPolicy={WIDGET_REFERRER_POLICY} onLoad={onLoad} className="h-full w-full border-0 bg-[var(--osio-bg-page)]" />
        ) : null}
        {stage === "shown" && framed ? null : (
          <div role="status" className={`absolute inset-0 bg-[var(--osio-bg-surface)] ${NOTE}`}>
            {framed ? (
              <>
                <span>{stage === "silent" ? "Not answering." : "Loading."}</span>
                {/* AO63: the widget's session is its own, never the app view's. */}
                <span>Sign in inside the widget.</span>
              </>
            ) : (
              <>
                <span>{WIDGET_HOLD_NOTE[plan.why]}</span>
                {opens ? openLink(`Open as app: ${app.title}`, OPEN, "Open as app") : null}
              </>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
