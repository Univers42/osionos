/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   sources.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's command sources, in rank order: the menus first, so no later source can
// replace a menu row. Each import() specifier is a literal in this file (LC21).

import { menuCommands } from "../commands";
import { usePageStore } from "@/store/usePageStore";

import { activeTab } from "../menus/menuActions";
import { askBotCommands } from "./askCommands";
import { databaseCommands } from "./databaseCommands";
import { createCommandRegistry } from "./registry";

const registry = createCommandRegistry();

export const registerCommands = registry.register;
export const commandSources = registry.sources;

registerCommands({ id: "menus", load: menuCommands });
registerCommands({
  id: "settings",
  lazy: true,
  load: () => import("@/features/settings/model/settingsCommands").then((module) => module.loadSettingsPaletteCommands()),
});
registerCommands({
  id: "page",
  lazy: true,
  load: () => import("@/features/page-shells/model/layoutPaletteCommands").then((module) => module.layoutPaletteCommands()),
});
registerCommands({ id: "ask", load: askBotCommands });
registerCommands({
  id: "database",
  load: () =>
    databaseCommands({
      currentPage: () => {
        const tab = activeTab();
        if (tab?.kind !== "page") return null;
        const title = usePageStore.getState().pageById(tab.pageId)?.title ?? tab.title ?? "";
        return { id: tab.pageId, workspaceId: tab.workspaceId, title };
      },
      create: (options) =>
        void import("@/entities/page/model/createDatabasePage").then((module) =>
          module.createDatabasePageInPrivateWorkspace(undefined, options),
        ),
    }),
});
registerCommands({
  id: "quicklinks",
  lazy: true,
  load: () => import("./launcherPrefsStore").then((module) => module.quicklinkCommands()),
});
registerCommands({
  id: "web",
  lazy: true,
  load: () =>
    Promise.all([import("./webTabCommands"), import("@/widgets/workspace-grid/model/webTabActions"), import("../useSiteVisits")]).then(
      ([commands, actions, sites]) =>
        commands.webTabCommands({
          open: () => actions.openWebTab(null),
          openBeside: actions.openWebTabBeside,
          clearHistory: sites.hasBrowsingHistory() ? sites.clearBrowsingHistory : undefined,
        }),
    ),
});
registerCommands({
  id: "ai-commands",
  lazy: true,
  load: () => import("./aiCommandRows").then((module) => module.aiCommandRows()),
});
registerCommands({
  id: "apps",
  lazy: true,
  load: () => import("./appSources").then((module) => module.loadAppRows()),
});
// Last, and yielding by label: the menus already show "Undo", so Run adds only what they lack.
registerCommands({
  id: "automations",
  lazy: true,
  yieldsToLabels: true,
  load: () => import("./automationRows").then((module) => module.automationRows()),
});

/** The account's aliases and quicklink keywords; loaded with the lazy sources on each open. */
export const loadLauncherAliases = () => import("./launcherPrefsStore").then((module) => module.launcherAliases());
