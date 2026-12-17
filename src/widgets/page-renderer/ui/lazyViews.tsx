/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   lazyViews.tsx                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Per-category code-split boundaries. Each pane/home surface (editor, database,
 * graph, gallery, channel, trash, agent) is its own async chunk so opening one
 * surface only downloads that surface's code — the dashboard no longer drags in
 * the graph engine + database + second brain. Deep import paths (not barrels)
 * keep each chunk minimal and prevent the heavy UI from leaking back into the
 * entry. Consumers wrap usage in <Suspense>.
 */

import { lazy, type ComponentType } from "react";

export const LazyOsionosPage = lazy(() =>
  import("@/pages/notion-page/ui/NotionPage").then((m) => ({ default: m.OsionosPage })),
);

export const LazyAgentConversationPage = lazy(() =>
  import("@/widgets/agent-conversation/ui/AgentConversationPage").then((m) => ({ default: m.AgentConversationPage })),
);

export const LazyDatabaseBlock = lazy(() =>
  import("@/widgets/database-view/ui/DatabaseBlock").then((m) => ({ default: m.DatabaseBlock })),
);

export const LazyWorkspaceDatabaseBlock = lazy(() =>
  import("@/widgets/database-view/ui/WorkspaceDatabaseBlock").then((m) => ({ default: m.WorkspaceDatabaseBlock })),
);

export const LazyChannelMessagesView = lazy(() =>
  import("@/widgets/channel-messages/ui/ChannelPane").then((m) => ({ default: m.ChannelPane })),
);

export const LazyMessagesView = lazy(() =>
  import("@/widgets/messages-view/ui/MessagesView").then((m) => ({ default: m.MessagesView })),
);

export const LazyCollabBrowseView = lazy(() =>
  import("@/widgets/collab-browse/ui/CollabBrowseView").then((m) => ({ default: m.CollabBrowseView })),
);

export const LazyCommunityList = lazy(() =>
  import("@/features/communities/CommunityList").then((m) => ({ default: m.CommunityList })),
);

export const LazyEmbedAppView = lazy(() =>
  import("@/widgets/embed-app/ui/EmbedAppView").then((m) => ({ default: m.EmbedAppView })),
);

export const LazyWhiteboardPane = lazy(() =>
  import("@/features/whiteboard/ui/WhiteboardPane").then((m) => ({ default: m.WhiteboardPane })),
);

export const LazyTrashView = lazy(() =>
  import("@/pages/trash-view/ui/TrashView").then((m) => ({ default: m.TrashView })),
);

export const LazyProfileView = lazy(() =>
  import("@/widgets/profile-page/ProfileView").then((m) => ({ default: m.ProfileView })),
);

export const LazyProfilePageView = lazy(() =>
  import("@/widgets/profile-page/ProfilePageView").then((m) => ({ default: m.ProfilePageView })),
);

export const LazyHomeWorkspaceMode = lazy(() =>
  import("@/widgets/home-variants/ui/HomeWorkspaceMode").then((m) => ({ default: m.HomeWorkspaceMode })),
);

export const LazyAppsDesktop = lazy(() =>
  import("@/widgets/apps-desktop/ui/AppsDesktop").then((m) => ({ default: m.AppsDesktop })),
);

// The BaaS console is its own self-contained lazy boundary (Suspense lives
// inside the feature), re-exported here so PaneContent imports it like the rest.
export { LazyBaasConsoleView } from "@/features/baas-console";

export const LazyAdminSpaceView = lazy(() =>
  import("@/widgets/admin-space").then((m) => ({ default: m.AdminSpaceView })),
);

// The settings body is reached only for kind==='settings' tabs: the modal (and
// its ~600 KiB of heavy deps) is gone — the view plus one panel per section now
// split across their own chunks.
export const LazySettingsView = lazy(() =>
  import("@/features/settings/ui/SettingsView").then((m) => ({ default: m.SettingsView })),
);

// Its own chunk: the JSON editor brings Monaco's JSON language and worker.
export const LazyThemeJsonView = lazy(() =>
  import("@/features/theme-editor/ui/ThemeJsonEditor").then((m) => ({ default: m.ThemeJsonEditor })),
);

export const LazyChatShell = lazy(() =>
  import("@/widgets/chat-shell").then((m) => ({ default: m.ChatShell })),
);

// The Notion-style Library: its own chunk so the tree table never rides the
// warm pane path. The rail prefetches it on hover and the pane then renders the
// loaded component directly: React.lazy suspends once even for a cached chunk and
// React holds the reveal back ~300ms (live first open 319ms, 2026-10-29).
const loadPageLibraryView = () =>
  import("@/features/page-library").then((m) => ({ default: m.PageLibraryView }));
let readyLibraryView: ComponentType | undefined;

export const LazyPageLibraryView = lazy(loadPageLibraryView);

/** Starts the Library chunk download; a failure is left to the lazy path's error boundary. */
export function prefetchPageLibraryView(): void {
  if (readyLibraryView) return;
  loadPageLibraryView().then(
    (module) => { readyLibraryView = module.default; },
    () => undefined,
  );
}

/** The Library component once its prefetch has finished, else undefined. */
export function readyPageLibraryView(): ComponentType | undefined {
  return readyLibraryView;
}

// Deep import (never a barrel): the code editor pulls the Monaco core + its
// language grammars, a large chunk that must never leak onto the warm pane path. Only reached
// for surface==='code' pages.
export const LazyMachineFileTab = lazy(() =>
  import("@/features/machines/ui/MachineFileTab").then((m) => ({ default: m.MachineFileTab })),
);

export const LazyCodeFileView = lazy(() =>
  import("@/features/ide/ui/CodeFileView").then((m) => ({ default: m.CodeFileView })),
);

export const LazyBrowserPane = lazy(() =>
  import("@/widgets/browser-pane/ui/BrowserPane").then((m) => ({ default: m.BrowserPane })),
);

export const LazyProgramPane = lazy(() =>
  import("@/widgets/program-pane/ui/ProgramPane").then((m) => ({ default: m.ProgramPane })),
);
