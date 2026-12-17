/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   PaneContent.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { Suspense, useState } from "react";

import { ErrorBoundary, LoadingPane } from "@/shared/ui";
import { usePageStore } from "@/store/usePageStore";
import { isAiConfigured } from "@/features/ai/api/aiClient";
import { usePageBackground } from "@/features/backgrounds/model/usePageBackground";
import { BackgroundCredit } from "@/features/backgrounds/ui/BackgroundCredit";
import type { WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";
import { tabToActivePage } from "@/widgets/workspace-grid/model/layoutSync";
import { HomeTabView } from "./HomeTabView";
import { FolderTabView } from "./FolderTabView";
import {
  LazyAgentConversationPage,
  LazyBaasConsoleView,
  LazyBrowserPane,
  LazyProgramPane,
  LazyChannelMessagesView,
  LazyCollabBrowseView,
  LazyCommunityList,
  LazyDatabaseBlock,
  LazyEmbedAppView,
  LazyWhiteboardPane,
  LazyMessagesView,
  LazyAdminSpaceView,
  LazyChatShell,
  LazyCodeFileView,
  LazyMachineFileTab,
  LazyOsionosPage,
  LazyPageLibraryView,
  readyPageLibraryView,
  LazyProfilePageView,
  LazySettingsView,
  LazyThemeJsonView,
  LazyTrashView,
  LazyWorkspaceDatabaseBlock,
} from "./lazyViews";
// Deep path, NOT the barrel: `@/widgets/database-view` has a side-effect
// `import './model/dataSourceProvider'` that pulls knownDatabaseState (and its
// ~458KB seed JSON) onto this warm pane path. The constants module is leaf-pure.
import { WS_FILES_DB_ID, WS_FOLDERS_DB_ID } from "@/widgets/database-view/model/workspaceDatabaseConstants";

/** A page tab: the agent, code or osionos view. The osionos page loads its own body
 *  (usePageBodyLoad) and the code view its own file, so the tab fetches nothing.
 *  EVERY pane mounts its own live, editable editor so several files can be edited
 *  side by side. The editor is fully keyed by pageId and, because we pass
 *  activePageRef, the pane does NOT subscribe to the global activePage
 *  (NotionPage), so panes stay isolated: typing in one persists to that pane's
 *  page and does not re-render the others. Background panes stay cheap via
 *  PaneView's serial idle-mount + `contain: layout paint` isolation. */
const PageTabView: React.FC<{ tab: WorkspaceTab; paneId?: string; chrome?: "bar" | "none" }> = ({ tab, chrome }) => {
  const page = usePageStore((s) => s.pageById(tab.pageId));

  if (!page) return <LoadingPane />;
  if (page.surface === "agent") {
    return <div className="h-full overflow-hidden bg-[var(--osio-bg-page)]">{isAiConfigured() ? <LazyChatShell /> : <LazyAgentConversationPage pageId={tab.pageId} />}</div>;
  }
  // IDE code file: line-based Monaco editor instead of the block editor.
  if (page.surface === "code") {
    return <div className="h-full overflow-hidden"><LazyCodeFileView pageId={tab.pageId} /></div>;
  }
  return <PageSurface tab={tab} chrome={chrome} />;
};

/** The page surface: the one non-scrolling host the page background paints (H3), so it
 *  covers the page inside its pane for every page type, never the canvas around it. */
const PageSurface: React.FC<{ tab: WorkspaceTab; chrome?: "bar" | "none" }> = ({ tab, chrome }) => {
  const [setSurface, credit] = usePageBackground(tab.pageId);
  return (
    <div ref={setSurface} data-osio-page-surface className="relative h-full overflow-hidden">
      <LazyOsionosPage pageId={tab.pageId} activePageRef={tabToActivePage(tab)} chrome={chrome} />
      <BackgroundCredit credit={credit} />
    </div>
  );
};

/** The frame most kinds share: a failing or loading view stays inside its own pane. */
const LazyFrame: React.FC<{ scroll?: boolean; children: React.ReactNode }> = ({ scroll = false, children }) => (
  <ErrorBoundary>
    <Suspense fallback={<LoadingPane />}>
      <div className={scroll ? "h-full overflow-auto bg-[var(--osio-bg-page)]" : "h-full overflow-hidden bg-[var(--osio-bg-page)]"}>{children}</div>
    </Suspense>
  </ErrorBoundary>
);

/** Render the right view for one tab — the per-pane equivalent of MainContent. */
interface PaneContentProps {
  tab: WorkspaceTab;
  paneId?: string;
  /** "none" when the pane's tab strip carries the page actions, so the page drops its own bar. */
  chrome?: "bar" | "none";
}

const PaneContentImpl: React.FC<PaneContentProps> = ({ tab, paneId, chrome }) => {
  if (tab.kind === "home") return <HomeTabView chrome={chrome} />;
  if (tab.kind === "machine-file") {
    return (
      <ErrorBoundary>
        <Suspense fallback={<LoadingPane />}>
          <LazyMachineFileTab fileKey={tab.fileKey ?? ""} machine={tab.machine} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (tab.kind === "folder") return <FolderTabView tab={tab} paneId={paneId} />;

  if (tab.kind === "trash") return <LazyFrame scroll><LazyTrashView /></LazyFrame>;

  if (tab.kind === "database") {
    // The workspace database renders through WorkspaceDatabaseBlock (live page-store
    // adapter + record peek + the templates "New" button); other databases use the
    // raw block. This keeps the templates feature consistent with the ?home=database
    // home variant.
    const isWorkspaceDb = tab.databaseId === WS_FILES_DB_ID || tab.databaseId === WS_FOLDERS_DB_ID;
    return (
      <ErrorBoundary>
        <Suspense fallback={<LoadingPane />}>
          <div className="h-full min-h-0 overflow-hidden bg-[var(--osio-bg-page)]">
            {isWorkspaceDb ? (
              <LazyWorkspaceDatabaseBlock databaseId={tab.databaseId ?? WS_FILES_DB_ID} mode="full" chrome="full" />
            ) : (
              <LazyDatabaseBlock databaseId={tab.databaseId ?? tab.pageId} initialViewId={tab.viewId ?? undefined} mode="full" />
            )}
          </div>
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (tab.kind === "profile") return <LazyFrame><LazyProfilePageView userId={tab.pageId} /></LazyFrame>;

  if (tab.kind === "console") return <LazyFrame><LazyBaasConsoleView /></LazyFrame>;

  if (tab.kind === "admin") return <LazyFrame><LazyAdminSpaceView /></LazyFrame>;

  if (tab.kind === "settings") return <LazyFrame><LazySettingsView /></LazyFrame>;

  if (tab.kind === "theme-json") return <LazyFrame><LazyThemeJsonView pageId={tab.pageId} /></LazyFrame>;

  if (tab.kind === "chat") return <LazyFrame><LazyChatShell /></LazyFrame>;

  if (tab.kind === "page-library") return <LazyFrame><PageLibraryPane /></LazyFrame>;

  if (tab.kind === "messages") return <LazyFrame><LazyMessagesView /></LazyFrame>;

  if (tab.kind === "collab") return <LazyFrame scroll><LazyCollabBrowseView /></LazyFrame>;

  if (tab.kind === "community") return <LazyFrame><LazyCommunityList /></LazyFrame>;

  if (tab.kind === "channel" || tab.kind === "group") return <LazyFrame><LazyChannelMessagesView channelId={tab.pageId} workspaceId={tab.workspaceId} title={tab.title ?? ""} /></LazyFrame>;

  if (tab.kind === "embed") return <LazyFrame><LazyEmbedAppView url={tab.url ?? ""} title={tab.title ?? ""} /></LazyFrame>;

  if (tab.kind === "browser") return <LazyFrame><LazyBrowserPane tab={tab} /></LazyFrame>;
  if (tab.kind === "program") return <LazyFrame><LazyProgramPane tab={tab} /></LazyFrame>;

  if (tab.kind === "whiteboard") return <LazyFrame><LazyWhiteboardPane tab={tab} /></LazyFrame>;

  // A kind this build no longer renders (a tab persisted by a newer or older build).
  if (tab.kind !== "page") {
    return (
      <div role="status" className="flex h-full items-center justify-center p-6 text-sm text-[var(--osio-fg-muted)]">
        This tab can no longer be shown. Close it to continue.
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingPane />}>
        <PageTabView tab={tab} paneId={paneId} chrome={chrome} />
      </Suspense>
    </ErrorBoundary>
  );
};

// Memoized: a sibling pane gaining focus or a drag starting re-renders PaneView,
// but the tab/paneId here are stable per layout node, so this editor subtree is
// skipped — the dominant cost when 8 panes are open.
export const PaneContent = React.memo(PaneContentImpl);

// Picked once per mount: swapping lazy -> ready mid-life would remount the view.
const PageLibraryPane: React.FC = () => {
  const [View] = useState(() => readyPageLibraryView() ?? LazyPageLibraryView);
  return <View />;
};
