/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   lazyAppRegions.tsx                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/02 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/02 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { lazy, Suspense } from "react";
import type { AppWidgetSlotProps } from "@/entities/block/ui/appWidgetSlot";
import { PHONE_QUERY } from "@/shared/config/useResponsiveSidebar";
import { contentFallback } from "./contentFallback";

/**
 * Code-split the heavy editor / page-renderer subtree (block editor, katex,
 * table & canvas editors, …) out of the entry chunk. Only SignedInApp imports
 * this module, so none of it (nor its boot-time warmups) reaches the sign-in
 * screen. The app shell paints first while these regions stream in on demand.
 */
const MachineViewImpl = lazy(() =>
  import("@/features/ide/vscode/ui/MachineView").then((module) => ({
    default: module.MachineView,
  })),
);

// Unified workbench (grid + dock + status bar). Own chunk.
const WorkbenchImpl = lazy(() =>
  import("@/widgets/workbench/ui/Workbench").then((module) => ({ default: module.Workbench })),
);

// Warm the workbench SHELL (it statically holds the grid + panes) in parallel with
// the entry bundle so it is ready by the time auth resolves -- removes the lazy-load
// waterfall from LCP without putting the editor back on the critical path. Deep path
// so we warm only the shell, never the block-editor tree (that loads when a page opens).
void import("@/widgets/workbench/ui/Workbench");

// Warm the page-editor chunk for the default Home view (it renders the dashboard
// *page*, OsionosPage). Without warming, the editor only requests after the
// entry + shell parse -- a 3-hop waterfall that dominated LCP. But warming it
// eagerly competes with the entry for a slow mobile pipe and pushes FCP back, so
// schedule it at idle: desktop fires within ms (editor ready well before LCP),
// while a throttled mobile CPU paints first, then preloads for the dashboard.
// Only the dashboard / page surfaces render the editor. Skip the warm for the
// graph / database / gallery Home variants so they don't pay the editor's parse
// cost (it measurably dragged those surfaces' mobile scores down). Mirrors the
// variant resolution in HomeTabView (?home= wins over the persisted choice).
function initialSurfaceUsesEditor(): boolean {
  if (globalThis.window === undefined) return false;
  const linked = new URLSearchParams(globalThis.location.search).get("home");
  // "graph" is a graph surface in every build (legacy or graph_render), never the editor.
  if (linked) return linked === "dashboard";
  const stored = globalThis.localStorage?.getItem("osionos.home.variant");
  return stored !== "database" && stored !== "graph";
}

/**
 * True when a speculative download is unwelcome: the visitor asked the browser to save
 * data, or the viewport is the phone one (the editor is ~1.7 MB and loads on first page open).
 */
function warmIsUnwelcome(): boolean {
  const connection = (globalThis.navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return true;
  return globalThis.matchMedia?.(PHONE_QUERY).matches ?? false;
}

if (initialSurfaceUsesEditor() && !warmIsUnwelcome()) {
  const warmEditor = (): void => { void import("@/pages/notion-page/ui/NotionPage"); };
  if (typeof globalThis.requestIdleCallback === "function") {
    globalThis.requestIdleCallback(warmEditor, { timeout: 2500 });
  } else {
    globalThis.setTimeout(warmEditor, 1200);
  }
}

// A ?settings=<section>#<anchor> link opens the settings tab at that anchor.
// Read next to the ?home= link above: both are one-shot boot deep links. The
// dynamic import keeps the settings registry out of the entry chunk; the link
// drops itself from the URL, so a reload does not reopen it.
if (globalThis.window !== undefined) {
  void import("@/features/settings/model/settingsDeepLink").then((module) => module.applySettingsDeepLink());
}

// A ?u=<username> link opens that member's profile tab, once, the same way.
if (globalThis.window !== undefined) {
  void import("@/widgets/profile-page/model/profileDeepLink").then((module) => module.applyProfileDeepLink());
}

// A ?invite=<token> link accepts that workspace invite once the session resolves.
if (globalThis.window !== undefined) {
  void import("@/features/settings/people/inviteDeepLink").then((module) => module.applyInviteDeepLink());
}

// A ?page=<id> link opens that page once the session resolves, or shows the
// no-access screen when it cannot be read.
if (globalThis.window !== undefined) {
  void import("@/features/page-link/pageLinkBoot").then((module) => {
    module.applyPageDeepLink();
    module.applyTabUrlSync();
  });
}

export function LazyMachineView() {
  return <Suspense fallback={contentFallback}>{<MachineViewImpl />}</Suspense>;
}

export function LazyWorkbench() {
  return <Suspense fallback={contentFallback}>{<WorkbenchImpl />}</Suspense>;
}

const AppWidgetBlockImpl = lazy(() =>
  import("@/widgets/apps-desktop/ui/AppWidgetBlock").then((m) => ({ default: m.AppWidgetBlock })),
);

/** What draws a page's app widget block: its code is fetched the first time one is on screen. */
export const drawAppWidgetBlock = (props: AppWidgetSlotProps): React.ReactNode => <AppWidgetBlockImpl {...props} />;
