/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   panelLoaders.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 06:25:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 06:25:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// One loader per lazy panel, shared by React.lazy and the rail's prefetch: a
// pointer resting on a rail icon starts the download, so the first click on it
// finds the chunk already there. Deep imports, never barrels (a barrel would
// pull the editor renderer onto the warm chunk).

import { hasDesktopLocalFolders } from "@/features/machines/model/desktopFilesFrame";
import type { ActivePanel } from "@/shared/config/uiStore";

export const PANEL_LOADERS = {
  search: () => import("@/features/search/ui/SearchPanel").then((m) => ({ default: m.SearchPanel })),
  agents: () => import("./panels/AgentsPanel").then((m) => ({ default: m.AgentsPanel })),
  conversations: () => import("./panels/ConversationsPanel").then((m) => ({ default: m.ConversationsPanel })),
  assistant: () => import("@/widgets/chat-shell/ui/AssistantPanel").then((m) => ({ default: m.AssistantPanel })),
  public: () => import("./panels/PublicSwitcherPanel").then((m) => ({ default: m.PublicSwitcherPanel })),
  marketplace: () => import("./panels/MarketplacePanel").then((m) => ({ default: m.MarketplacePanel })),
  database: () => import("@/widgets/database-view/ui/DatabasesPanel").then((m) => ({ default: m.DatabasesPanel })),
  templates: () => import("@/widgets/templates-panel/ui/TemplatesPanel").then((m) => ({ default: m.TemplatesPanel })),
  notifications: () => import("@/widgets/notifications/ui/NotificationsPanel").then((m) => ({ default: m.NotificationsPanel })),
  tasks: () => import("@/widgets/tasks/ui/MyTasksPanel").then((m) => ({ default: m.MyTasksPanel })),
  // The files edition has no workspace sandbox; its git runs in main for this computer's folders (groot ADR 0109 U3).
  scm: () => hasDesktopLocalFolders()
    ? import("@/features/machines/ui/DesktopSourceControl").then((m) => ({ default: m.DesktopSourceControl }))
    : import("@/features/ide/ui/IdeSourceControl").then((m) => ({ default: m.IdeSourceControl })),
  // The files edition runs a folder's own tasks in a terminal tab of this computer (groot ADR 0109 U4).
  run: () => hasDesktopLocalFolders()
    ? import("@/features/machines/ui/DesktopRunTasks").then((m) => ({ default: m.DesktopRunTasks }))
    : import("@/features/ide/ui/IdeRunPanel").then((m) => ({ default: m.IdeRunPanel })),
  problems: () => import("@/features/ide/ui/IdeProblemsPanel").then((m) => ({ default: m.IdeProblemsPanel })),
  issues: () => import("@/features/issues/ui/IssuesPanel").then((m) => ({ default: m.IssuesPanel })),
} satisfies Partial<Record<ActivePanel, () => Promise<{ default: React.ComponentType }>>>;

const started = new Set<ActivePanel>();
const ready = new Map<ActivePanel, React.ComponentType>();

/** Starts downloading a panel's chunk once; the bundler caches the module. */
export function prefetchPanel(panel: ActivePanel): void {
  if (started.has(panel) || !(panel in PANEL_LOADERS)) return;
  started.add(panel);
  PANEL_LOADERS[panel as keyof typeof PANEL_LOADERS]()
    .then((module) => { ready.set(panel, module.default); })
    .catch(() => started.delete(panel));
}

/** The panel's component once its prefetch has finished. Rendering it directly
 *  skips React.lazy, which suspends once even for a loaded chunk, and React
 *  then holds the revealed content back for about 300ms (measured 316-344ms
 *  from click to content, 10/10 opens, offline test build). */
export function readyPanel(panel: ActivePanel): React.ComponentType | undefined {
  return ready.get(panel);
}
