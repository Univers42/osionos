/**
 * The page background (H3) for one page: its own override, else the workspace default,
 * painted onto the page surface the caller attaches the ref to — inside the pane, so every
 * page type and every pane carries its own page's background.
 */

import { useState } from "react";

import { useUserStore } from "@/features/auth/model/useUserStore";
import { pageConfigKey, usePageConfigStore } from "@/shared/config/pageConfigStore";
import { resolveBackground, type UnsplashCredit } from "@/shared/lib/background/background";
import { useWorkspaceSettingsStore } from "@/store/settings/useWorkspaceSettingsStore";

import { usePatternTiles, useScopePaint } from "./useScopePaint";

/** [the setter to pass as the surface's ref, the credit owed for an Unsplash photo (HC16)]. */
export type PageBackground = readonly [setSurface: (element: HTMLElement | null) => void, credit: UnsplashCredit | null];

export function usePageBackground(pageId: string): PageBackground {
  const userId = useUserStore((s) => s.activeUserId) ?? "";
  const workspaceId = useUserStore((s) => s.activeWorkspace()?._id ?? "");
  const workspace = useWorkspaceSettingsStore((s) => (workspaceId ? s.data[workspaceId]?.backgrounds : undefined));
  // Page configs are keyed like usePageActions writes them: "anonymous" stands in for no user.
  const page = usePageConfigStore((s) => s.configs[pageConfigKey(userId || "anonymous", pageId)]?.background);
  const [target, setSurface] = useState<HTMLElement | null>(null);

  const shown = resolveBackground("page", { page, workspace });
  const tiles = usePatternTiles([shown]);
  // A page's own upload is signed as the page's; the workspace default as the workspace's (HC19).
  const authority = resolveBackground("page", { page }) ? pageId : `workspace:${workspaceId}`;
  useScopePaint({ target, scope: "page", background: shown, authority, tiles });
  return [setSurface, shown?.kind === "unsplash" ? shown.credit : null];
}
