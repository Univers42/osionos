/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   SignedInApp.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/04/03 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/05/12 23:14:08 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


import React, { useEffect, type MutableRefObject } from "react";

import { useUserStore } from "@/features/auth/model/useUserStore";
import { useAppBackgrounds } from "@/features/backgrounds/model/useAppBackgrounds";
import { usePageSync } from "@/store/sync/usePageSync";
import { useUnreadSync } from "@/store/chat/useUnreadSync";
import { useNotifyLive } from "@/store/chat/useNotifyLive";
import { useFavoritesStore } from "@/store/favorites/favoritesStore";
import { usePresenceHeartbeat } from "@/shared/people/usePresenceHeartbeat";
import { useZenMode } from "@/shared/config/useZenMode";
import { useUIStore } from "@/shared/config/uiStore";
import { useTemplateRecurrence } from "@/store/sync/templateRecurrence";
import { usePageStore } from "@/store/usePageStore";
import type { ActivePage } from "@/entities/page";
import { useLayoutPagePrune } from "@/widgets/workspace-grid/model/useLayoutPagePrune";
import { useNavHistoryRecorder } from "@/widgets/workspace-grid/model/useNavHistory";
import { useDocumentTitle } from "@/widgets/workspace-grid/model/tabTitle";
import { activeTabOf } from "@/widgets/workspace-grid/model/layoutTree";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import { SidebarHosts } from "./SidebarHosts";
import { LazyMachineView, LazyWorkbench, drawAppWidgetBlock } from "./lazyAppRegions";
import { syncObjectDbForAccount } from "./objectDbAccountSync";
import { objectDatabaseServerSyncReady } from "@/widgets/database-view/model/objectDatabaseSyncReady";
import { ShellHosts } from "./ShellHosts";
import { PHONE_QUERY, useResponsiveSidebar } from "@/shared/config/useResponsiveSidebar";
import { useMediaQuery } from "@/shared/config/useMediaQuery";
import { PhoneApp } from "./PhoneApp";
import { openSettings } from "@/features/settings/model/settingsNav";
import { readOAuthReturn } from "@/features/ai/model/aiOAuthReturn";
import { useAutomationDispatcher } from "@/features/automations/model/useAutomationDispatcher";
import { useConnectivityNotices } from "@/features/connectivity/model/useConnectivityNotices";
import { useVariablesSync } from "@/features/variables/model/useVariablesSync";
import { useDatabaseAutomationBridge } from "@/widgets/database-view/model/useDatabaseAutomationBridge";
import { TopBar } from "@/widgets/top-bar";
import { followHistoryOwner } from "@/widgets/top-bar/model/launcher/historyOwner";
import { desktopHistoryBridge } from "@/shared/lib/webTab/historyBridge";
import { AppWidgetSlotContext } from "@/entities/block/ui/appWidgetSlot";
import { BindingSourcesProvider } from "@/features/bindings/ui/BindingSourcesProvider";
import { selectInferencePort } from "@/features/ai/model/aiInferencePort";
import { localProviderPort } from "@/features/ai/model/localProviderPort";
import { setInferencePort, useChatStore } from "@/features/chat/model/useChatStore";
import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";

// The Assistant pane talks to a port chosen once, when this chunk loads: ASAP Local's own provider
// (the desktop holds the key), the AI service when a base URL is configured, the offline stub otherwise.
const finishedTurns = (conversationId: string) =>
  useChatStore.getState().messages
    .filter((m) => m.conversationId === conversationId && m.status !== "streaming" && m.status !== "error")
    .map((m) => ({ role: m.role, content: m.content }));
setInferencePort(IS_LOCAL_FILES_EDITION ? localProviderPort(finishedTurns) : selectInferencePort());

const LazyNoAccessScreen = React.lazy(() =>
  import("@/features/page-link/NoAccessScreen").then((module) => ({ default: module.NoAccessScreen })),
);

export type SignedInAppProps = {
  /** The page the user was last on, read before any init effect could reset it. */
  persistedActivePage: ActivePage | null;
  /** The account the object-database sync last ran for; owned by App so it outlives a sign-out. */
  objectDbPrevUser: MutableRefObject<string | null>;
};

/**
 * Everything that only exists once a session does: the page and chat syncs, the automation
 * hooks, the top bar, sidebars and the workbench. App loads it lazily, so the sign-in
 * screen's chunk graph holds none of it.
 */
function useSignedInServices({ persistedActivePage, objectDbPrevUser }: SignedInAppProps): void {
  const activeUserId = useUserStore((s) => s.activeUserId);
  const seeded = usePageStore((s) => s.seeded);
  useEffect(() => {
    if (readOAuthReturn(globalThis.location?.href ?? "")) openSettings("ai_connections");
  }, []);
  usePageSync();
  useNavHistoryRecorder();
  useLayoutPagePrune();
  useDocumentTitle();
  useUnreadSync();
  useNotifyLive();
  useConnectivityNotices();
  usePresenceHeartbeat();
  useTemplateRecurrence();
  useResponsiveSidebar();
  useAutomationDispatcher();
  useVariablesSync();
  useDatabaseAutomationBridge();
  useEffect(() => followHistoryOwner(desktopHistoryBridge(), useUserStore), []);
  useEffect(() => {
    if (activeUserId) void useFavoritesStore.getState().hydrate();
  }, [activeUserId]);
  useEffect(() => {
    return syncObjectDbForAccount(
      () => import("@/widgets/database-view/model/knownDatabaseState"),
      objectDbPrevUser,
      activeUserId,
      objectDatabaseServerSyncReady,
    );
  }, [activeUserId, objectDbPrevUser]);
  useEffect(() => {
    if (!seeded || !persistedActivePage) return;
    const store = usePageStore.getState();
    if (store.activePage || store.showTrash) return;
    // A boot deep link (?settings=, ?u=) may already have focused another tab of the restored
    // layout without setting an active page; reopening the last page would take its focus back.
    const layout = useWorkspaceLayout.getState();
    const focused = layout.scope ? activeTabOf(layout.root, layout.activePaneId) : null;
    if (focused && focused.pageId !== persistedActivePage.id) return;
    if (store.pageById(persistedActivePage.id)) store.openPage(persistedActivePage);
  }, [seeded, persistedActivePage]);
  useAppBackgrounds();
}

export default function SignedInApp(props: SignedInAppProps) {
  useSignedInServices(props);
  const zen = useZenMode((s) => s.zen);
  const topBarAutoHide = useUIStore((s) => s.topBarAutoHide);
  const deniedPageId = usePageStore((s) => s.deniedPage?.pageId ?? null);
  const isPhone = useMediaQuery(PHONE_QUERY);
  const onOpenSettings = () => openSettings();

  if (globalThis.location?.pathname === "/machine") return <LazyMachineView />;
  if (isPhone) return <PhoneApp />;

  return (
    <AppWidgetSlotContext.Provider value={drawAppWidgetBlock}>
    <BindingSourcesProvider>
      <div
        data-testid="app-shell"
        data-osio-shell
        data-zen={zen ? "1" : undefined}
        data-topbar-autohide={topBarAutoHide ? "1" : undefined}
        className="relative flex flex-col h-screen w-screen overflow-hidden bg-[var(--osio-bg-canvas)]"
      >
        <a
          href="#osio-main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-[var(--osio-bg-page)] focus:px-3 focus:py-2 focus:text-sm focus:text-[var(--osio-fg-default)] focus-visible:ring-2 focus-visible:ring-[var(--osio-accent)]"
        >
          Skip to content
        </a>

        <TopBar onOpenSettings={openSettings} />

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <SidebarHosts edge="left" onOpenSettings={onOpenSettings} />

          <main id="osio-main" tabIndex={-1} className="flex-1 flex min-w-0 overflow-hidden relative outline-none">
            {deniedPageId ? (
              <React.Suspense fallback={null}>
                <LazyNoAccessScreen />
              </React.Suspense>
            ) : (
              <LazyWorkbench />
            )}
          </main>

          <SidebarHosts edge="right" onOpenSettings={onOpenSettings} />
        </div>

        <ShellHosts />
      </div>
    </BindingSourcesProvider>
    </AppWidgetSlotContext.Provider>
  );
}
