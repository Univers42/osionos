/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ActivityRail.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { Settings, CircleUser } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useUIStore } from "@/shared/config/uiStore";
import { isAutomationsEnabled } from "@/shared/config/featureFlags";
import { usePlatformRole, useUserStore } from "@/features/auth";
import { useAutomationStore } from "@/features/automations/model/useAutomationStore";
import { shortcutLabel } from "@/features/automations/model/shortcutLabel";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import { activeTabOf } from "@/widgets/workspace-grid/model/layoutTree";
import { profileTab } from "@/widgets/workspace-grid/model/layoutPersist";
import { useUnreadStore } from "@/store/chat/useUnreadStore";
import { useInstalledApps } from "@/features/marketplace/model/useInstalledApps";
import { isListableApp } from "@/features/marketplace/model/launchPolicy";
import { installedTab, railInstalledApps } from "@/features/marketplace/model/installedAppLauncher";
import { RailIcon } from "./RailIcon";
import { RailHomeButton } from "./RailHomeButton";
import { RailMoreMenu } from "./RailMoreMenu";
import { prefetchPanel } from "./panelLoaders";
import { RAIL_GROUPS, isRailItemActive, splitRailGroups, type RailItem } from "../model/railItems";
import { useConnectionNotifications, useIncomingInviteCount } from "@/widgets/notifications/model/useConnectionNotifications";
import { useNotificationsStore } from "@/store/chat/useNotificationsStore";

interface Props {
  onOpenSettings?: () => void;
}

const Separator: React.FC = () => <div aria-hidden className="my-1 h-px w-6 shrink-0 bg-[var(--osio-border-default)]" />;

/** The activity rail: Home, the primary places (`primary` in railItems), a "More" menu
 *  holding every other place and the installed apps, then Account and Settings.
 *  Clicking an icon opens its panel (the active one folds the panel); a pointer resting
 *  on an icon starts loading that panel. A navigation landmark around a tablist with
 *  roving arrow-key focus. Memoized: it re-renders only on its own state. */
export const ActivityRail = React.memo(function ActivityRail({ onOpenSettings }: Props) {
  const sidebarMode = useUIStore((s) => s.sidebarMode);
  const activePanel = useUIStore((s) => s.activePanel);
  const selectPanel = useUIStore((s) => s.selectPanel);
  const activePageId = useWorkspaceLayout((s) => activeTabOf(s.root, s.activePaneId)?.pageId);
  const installedMap = useInstalledApps((s) => s.installed);
  const automations = useAutomationStore(useShallow((s) => s.automations()));
  const unread = useUnreadStore((s) => Object.values(s.counts).reduce((sum, count) => sum + (count > 0 ? count : 0), 0));
  const listRef = useRef<HTMLDivElement>(null);
  const showKeys = isAutomationsEnabled();
  const platformRole = usePlatformRole();

  // Live connection-invitation notifications: hydrate + realtime; badge = incoming count.
  useConnectionNotifications();
  const inviteCount = useIncomingInviteCount();
  const notificationsUnread = useNotificationsStore((s) => s.unread);

  useEffect(() => useInstalledApps.getState().load(), []);
  const installedApps = useMemo(
    () => railInstalledApps(installedMap).filter((entry) => isListableApp(entry.identifier, entry.launchUrl)),
    [installedMap],
  );

  const runItem = useCallback(
    (item: RailItem) => {
      if (item.action.kind === "panel") {
        selectPanel(item.action.panel);
        return;
      }
      useWorkspaceLayout.getState().openTab(item.action.makeTab());
    },
    [selectPanel],
  );

  // Roving focus: Up/Down move between rail buttons.
  const onKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const buttons = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>('button[role="tab"]') ?? [],
    );
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (current === -1) return;
    event.preventDefault();
    const next = event.key === "ArrowDown" ? current + 1 : current - 1;
    buttons[(next + buttons.length) % buttons.length]?.focus();
  }, []);

  const location = { activePanel, panelShown: sidebarMode !== "rail", activePageId };
  const prefetchItem = (item: RailItem) => {
    if (item.prefetch) item.prefetch();
    else if (item.action.kind === "panel") prefetchPanel(item.action.panel);
  };
  const badgeOf = (item: RailItem) => {
    if (item.id === "notifications") return inviteCount + notificationsUnread;
    if (item.id === "conversations") return unread;
    return undefined;
  };

  const split = splitRailGroups(RAIL_GROUPS, platformRole);

  return (
    <nav aria-label="Activity rail" className="h-full shrink-0">
      <div
        ref={listRef}
        role="tablist"
        aria-orientation="vertical"
        aria-label="Activity bar"
        onKeyDown={onKeyDown}
        className="flex h-full w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto overflow-x-hidden py-2"
      >
        <RailHomeButton />
        {split.primary.map((group) => (
          <React.Fragment key={group.id}>
            <Separator />
            {group.items.map((item) => (
              <RailIcon
                key={item.id}
                label={item.label}
                Icon={item.Icon}
                keys={showKeys && item.commandId ? shortcutLabel(automations, item.commandId) ?? undefined : undefined}
                active={isRailItemActive(item, location)}
                badge={badgeOf(item)}
                onClick={() => runItem(item)}
                onIntent={() => prefetchItem(item)}
              />
            ))}
          </React.Fragment>
        ))}
        <Separator />
        <RailMoreMenu
          groups={split.more}
          apps={installedApps}
          isActive={(item) => isRailItemActive(item, location)}
          badgeOf={badgeOf}
          onRun={runItem}
          onIntent={prefetchItem}
          onOpenApp={(entry) => useWorkspaceLayout.getState().openTab(installedTab(entry))}
        />

        <div className="mt-auto flex flex-col items-center gap-1 pt-2">
          <RailIcon
            label="Account"
            Icon={CircleUser}
            onClick={() => {
              const userId = useUserStore.getState().activeUserId;
              if (userId) useWorkspaceLayout.getState().openTab(profileTab(userId));
            }}
          />
          <RailIcon label="Settings" Icon={Settings} onClick={() => onOpenSettings?.()} />
        </div>
      </div>
    </nav>
  );
});
