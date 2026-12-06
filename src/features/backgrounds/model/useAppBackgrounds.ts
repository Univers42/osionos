/**
 * The shell backgrounds host (H3), mounted once in the signed-in shell: hydrates the workspace
 * settings and paints the messenger and sidebar backgrounds on :root. The page background is
 * painted by each page surface itself (usePageBackground), so it covers the page, not the canvas.
 */

import { useEffect } from "react";

import { useUserStore } from "@/features/auth/model/useUserStore";
import { applyBackground, type RenderScope } from "@/shared/lib/background/applyBackgrounds";
import { resolveBackground } from "@/shared/lib/background/background";
import { useWorkspaceSettingsStore } from "@/store/settings/useWorkspaceSettingsStore";

import { usePatternTiles, useScopePaint } from "./useScopePaint";

const SHELL_SCOPES: readonly RenderScope[] = ["messenger", "sidebar"];

export function useAppBackgrounds(): void {
  const userId = useUserStore((s) => s.activeUserId) ?? "";
  const workspaceId = useUserStore((s) => s.activeWorkspace()?._id ?? "");
  const workspace = useWorkspaceSettingsStore((s) => (workspaceId ? s.data[workspaceId]?.backgrounds : undefined));

  useEffect(() => {
    if (userId && workspaceId) void useWorkspaceSettingsStore.getState().hydrate(userId, workspaceId);
  }, [userId, workspaceId]);

  const messenger = resolveBackground("messenger", { workspace });
  const sidebar = resolveBackground("sidebar", { workspace });
  const tiles = usePatternTiles([messenger, sidebar]);
  const authority = `workspace:${workspaceId}`;
  const root = document.documentElement;
  useScopePaint({ target: root, scope: "messenger", background: messenger, authority, tiles });
  useScopePaint({ target: root, scope: "sidebar", background: sidebar, authority, tiles });
  useEffect(() => () => {
    for (const scope of SHELL_SCOPES) applyBackground(document.documentElement, scope, null, null);
  }, []);
}
