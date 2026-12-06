/** ⋯ → Background (H3): the page's own background; the page id signs its uploads (HC19). */

import { useUserStore } from "@/features/auth";
import { pageConfigKey, usePageConfigStore } from "@/shared/config/pageConfigStore";
import { resolveBackground } from "@/shared/lib/background/background";
import { useWorkspaceSettingsStore } from "@/store/settings/useWorkspaceSettingsStore";

import { LazyBackgroundPicker } from "./LazyBackgroundPicker";

export function PageBackgroundPanel({ pageId }: { readonly pageId: string | undefined }) {
  const userId = useUserStore((state) => state.activeUserId) || "anonymous";
  const value = usePageConfigStore((state) => (pageId ? state.configs[pageConfigKey(userId, pageId)]?.background : undefined)) ?? null;
  const workspaceId = useUserStore((state) => state.activeWorkspace()?._id ?? "");
  const workspace = useWorkspaceSettingsStore((state) => (workspaceId ? state.data[workspaceId]?.backgrounds : undefined));
  const inherited = resolveBackground("workspace", { workspace });
  const updateConfig = usePageConfigStore((state) => state.updateConfig);
  if (!pageId) return <p className="px-2 py-3 text-sm text-[var(--osio-fg-muted)]">Open a page to set its background.</p>;
  return (
    <div className="w-[22rem] max-w-[calc(100vw-2rem)] p-2">
      <LazyBackgroundPicker scope="page" value={value} authority={pageId} inherited={inherited} onChange={(background) => void updateConfig(userId, pageId, { background })} />
    </div>
  );
}
