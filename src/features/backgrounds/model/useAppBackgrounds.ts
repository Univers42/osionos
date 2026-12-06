/**
 * The backgrounds host (H3), mounted once in the signed-in shell: resolves the page,
 * messenger and sidebar backgrounds from the page config and the workspace settings and
 * paints each on :root. The pattern registry loads only once a pattern is actually shown.
 */

import { useEffect, useState } from "react";

import { useUserStore } from "@/features/auth/model/useUserStore";
import { pageConfigKey, usePageConfigStore } from "@/shared/config/pageConfigStore";
import { applyBackground, type RenderScope } from "@/shared/lib/background/applyBackgrounds";
import { resolveBackground, type Background, type PatternTile, type UnsplashCredit } from "@/shared/lib/background/background";
import { appMediaSigner } from "@/shared/lib/media/appMediaSigner";
import { useWorkspaceSettingsStore } from "@/store/settings/useWorkspaceSettingsStore";
import { usePageStore } from "@/store/usePageStore";

import { paintScope } from "./paintScope";

type TileLookup = (id: string) => PatternTile | null;
const RENDER_SCOPES: readonly RenderScope[] = ["page", "messenger", "sidebar"];

/** Keyed by the value, not the object: a fresh-but-equal background from a store does not repaint. */
function useScopePaint(scope: RenderScope, background: Background | null, authority: string, tiles: TileLookup | null) {
  const key = JSON.stringify(background);
  useEffect(() => {
    let current = true;
    void paintScope(document.documentElement, scope, JSON.parse(key) as Background | null, {
      authority, signer: appMediaSigner, patternTile: tiles ?? (() => null), isCurrent: () => current,
    });
    return () => { current = false; };
  }, [scope, key, authority, tiles]);
}

/** Returns the credit owed for the page background, when it is an Unsplash photo (HC16). */
export function useAppBackgrounds(): UnsplashCredit | null {
  const userId = useUserStore((s) => s.activeUserId) ?? "";
  const workspaceId = useUserStore((s) => s.activeWorkspace()?._id ?? "");
  const pageId = usePageStore((s) => s.activePage?.id ?? "");
  const workspace = useWorkspaceSettingsStore((s) => (workspaceId ? s.data[workspaceId]?.backgrounds : undefined));
  // Page configs are keyed like usePageActions writes them: "anonymous" stands in for no user.
  const page = usePageConfigStore((s) => (pageId ? s.configs[pageConfigKey(userId || "anonymous", pageId)]?.background : undefined));
  const [tiles, setTiles] = useState<TileLookup | null>(null);

  useEffect(() => {
    if (userId && workspaceId) void useWorkspaceSettingsStore.getState().hydrate(userId, workspaceId);
  }, [userId, workspaceId]);

  const sources = { page, workspace };
  const shown = {
    page: pageId ? resolveBackground("page", sources) : null,
    messenger: resolveBackground("messenger", sources),
    sidebar: resolveBackground("sidebar", sources),
  };
  const needsTiles = Object.values(shown).some((background) => background?.kind === "pattern");
  useEffect(() => {
    if (!needsTiles || tiles) return;
    void import("@/shared/lib/background/patternTiles").then((module) => setTiles(() => module.patternTile));
  }, [needsTiles, tiles]);

  // A page's own upload is signed as the page's; the workspace default as the workspace's (HC19).
  const workspaceAuthority = `workspace:${workspaceId}`;
  const pageAuthority = resolveBackground("page", { page }) ? pageId : workspaceAuthority;
  useScopePaint("page", shown.page, pageAuthority, tiles);
  useScopePaint("messenger", shown.messenger, workspaceAuthority, tiles);
  useScopePaint("sidebar", shown.sidebar, workspaceAuthority, tiles);
  useEffect(() => () => {
    for (const scope of RENDER_SCOPES) applyBackground(document.documentElement, scope, null, null);
  }, []);
  return shown.page?.kind === "unsplash" ? shown.page.credit : null;
}
