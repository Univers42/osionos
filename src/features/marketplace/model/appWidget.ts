/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appWidget.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Whether an app's widget is framed here, and from where (ruling apps-os AO58, AO59, AO62).
// Pure: the caller says what this page is served from and whether it frames widgets at all.

import { APP_WIDGET_LIMITS, hostsOf, isOwnSite, widgetSiteRefusal } from "../../../../scripts/bridge-app-widget-rules.mjs";

import type { PagePropertyEntry } from "@/entities/page";
// Not the barrel: it re-exports the bridge client, which reads import.meta.env at load.
import { foreignPageHost } from "@/shared/lib/embed/foreignFrame";

import { healthPathOf, type AppEndpoint } from "./appEndpoints";
import { APP_KEYS, type AppMeta } from "./appMeta";

export { APP_WIDGET_LIMITS, hostsOf };

/** Why a widget is shown as a card with "Open as app" instead of a frame. */
export type WidgetHold = "unframed" | "insecure" | "own-site" | "private";

interface WidgetSize {
  /** Width and height in tiles of the Apps desktop. */
  w: number;
  h: number;
  /** The punycode host the widget comes from, always shown beside it (RL11). */
  displayHost: string;
}

export type WidgetPlan = (WidgetSize & { kind: "frame"; src: string }) | (WidgetSize & { kind: "hold"; why: WidgetHold });

export interface WidgetHost {
  /** The hosts this page and its own services are served from. */
  ownHosts: readonly string[];
  /** False where no widget is framed at all: see `framesWidgetsHere`. */
  framesWidgets: boolean;
}

/**
 * A browser frames widgets. The desktop app's page runs in the session that reaches this
 * machine's own services, so it frames them only when the desktop says it filters what a
 * widget's frame may reach (ruling apps-os AO60); a desktop that says nothing frames none.
 */
export function framesWidgetsHere(scope: { osionosDesktop?: { widgetFrames?: unknown } } = globalThis as never): boolean {
  return foreignPageHost(scope).framesForeignPages;
}

export const WIDGET_HOLD_NOTE: Readonly<Record<WidgetHold, string>> = {
  unframed: "This desktop app does not show widgets inside the page.",
  insecure: "Its address is not https, so it is not shown inside the page.",
  "own-site": "It comes from this app's own site, so it is not shown inside the page.",
  private: "It lives on a private network, so it is not shown inside the page.",
};

/**
 * Caveat: "public" is read from the address as written. A name that resolves to a private
 * address is framed on the web, where the browser's own local-network rules are the only guard
 * left; an address typed as a private one never is.
 */
function holdOf(endpoint: AppEndpoint, host: WidgetHost): WidgetHold | null {
  if (!host.framesWidgets) return "unframed";
  if (!endpoint.url.startsWith("https://")) return "insecure";
  if (isOwnSite(new URL(endpoint.url).hostname, host.ownHosts)) return "own-site";
  return endpoint.network === "public" || endpoint.network === "named" ? null : "private";
}

/** The widget's address on one endpoint, or null when the path would leave that origin. */
function widgetUrl(endpoint: AppEndpoint, path: string): string | null {
  try {
    const url = new URL(endpoint.origin + path);
    return url.origin === endpoint.origin ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * How an app's widget is drawn: framed from the first of its addresses that may be, else held
 * for the reason its first address gives. Null when the app has no widget or no address.
 */
export function widgetPlan(meta: Pick<AppMeta, "endpoints" | "surfaces">, host: WidgetHost): WidgetPlan | null {
  const widget = meta.surfaces.widget;
  const first = meta.endpoints[0];
  if (!widget || !first) return null;
  const size = { w: widget.w, h: widget.h };
  for (const endpoint of meta.endpoints) {
    const src = holdOf(endpoint, host) === null ? widgetUrl(endpoint, widget.path) : null;
    if (src !== null) return { kind: "frame", src, displayHost: new URL(endpoint.url).host, ...size };
  }
  return { kind: "hold", why: holdOf(first, host) ?? "insecure", displayHost: new URL(first.url).host, ...size };
}

/** The editor's widget fields: `on` is the switch, the rest is kept while it is off. */
export interface WidgetDraft {
  on: boolean;
  path: string;
  w: number;
  h: number;
}

// What a widget switched on for the first time starts as: the app's front page, three tiles by two.
const NEW_WIDGET = { path: "/", w: 3, h: 2 } as const;

export function widgetDraft(meta: Pick<AppMeta, "surfaces">): WidgetDraft {
  const widget = meta.surfaces.widget;
  return widget ? { on: true, ...widget } : { on: false, ...NEW_WIDGET };
}

type Widget = NonNullable<AppMeta["surfaces"]["widget"]>;

/**
 * The widget a draft stores (null: none), or what is wrong with it, said before anything is
 * sent. The bridge rules on it again; this is the same rule, answered at once.
 */
export function widgetFromDraft(draft: WidgetDraft, addresses: readonly string[], ownHosts: readonly string[]): { ok: true; widget: Widget | null } | { ok: false; message: string } {
  if (!draft.on) return { ok: true, widget: null };
  const path = healthPathOf(draft.path.trim());
  if (path === null) return { ok: false, message: "A widget path starts with one / and stays on the app's own address." };
  const fits = (n: number) => Number.isInteger(n) && n >= 1 && n <= APP_WIDGET_LIMITS.span;
  if (!fits(draft.w) || !fits(draft.h)) return { ok: false, message: `A widget is between 1 and ${APP_WIDGET_LIMITS.span} tiles wide and tall.` };
  const widget = { path, w: draft.w, h: draft.h };
  const refusal = widgetSiteRefusal({ widget }, addresses, ownHosts);
  return refusal ? { ok: false, message: refusal } : { ok: true, widget };
}

/**
 * The record entry that stores an app's surfaces. An app record keeps structured values
 * (addresses, surfaces) in the same list as a page's cells, whose type names cell values only,
 * hence the one cast.
 */
export function surfacesProperty(surfaces: AppMeta["surfaces"]): PagePropertyEntry {
  return { key: APP_KEYS.surfaces, label: "Surfaces", type: "text", value: surfaces as unknown as PagePropertyEntry["value"] };
}
