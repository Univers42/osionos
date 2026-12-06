/**
 * Settings → Appearance → Background (H3): the workspace default (shown behind pages without
 * their own), the messenger and the sidebar. Uploads here are signed by the workspace (HC19).
 */

import { useState } from "react";

import { Modal } from "@osionos/ui/primitives/Modal";
import { useUserStore } from "@/features/auth";
import { Section, SettingRow } from "@/features/settings/ui/settingsKit";
import type { Background, WorkspaceBackgroundScope } from "@/shared/lib/background/background";
import { useWorkspaceSettingsStore } from "@/store/settings/useWorkspaceSettingsStore";

import { backgroundLabel } from "../model/backgroundChoices";
import { LazyBackgroundPicker } from "./LazyBackgroundPicker";

const ROWS: ReadonlyArray<{ scope: WorkspaceBackgroundScope; title: string; description: string }> = [
  { scope: "workspace", title: "Pages", description: "Behind every page that has no background of its own." },
  { scope: "messenger", title: "Messenger", description: "Behind conversations." },
  { scope: "sidebar", title: "Sidebar", description: "Behind the page tree. Photos are not offered here, as no credit line fits." },
];

export function BackgroundSettings() {
  const userId = useUserStore((state) => state.activeUserId) || "anonymous";
  const workspaceId = useUserStore((state) => state.activeWorkspace()?._id ?? "");
  const backgrounds = useWorkspaceSettingsStore((state) => (workspaceId ? state.data[workspaceId]?.backgrounds : undefined));
  const [open, setOpen] = useState<WorkspaceBackgroundScope | null>(null);
  const row = ROWS.find((entry) => entry.scope === open);
  const set = (scope: WorkspaceBackgroundScope, background: Background | null) =>
    useWorkspaceSettingsStore.getState().update(userId, workspaceId, { backgrounds: { [scope]: background } });
  return (
    <Section title="Background" anchor="backgrounds" description="Patterns, colours and photos behind pages, the messenger and the sidebar. A page can set its own from its ⋯ menu.">
      {ROWS.map(({ scope, title, description }) => (
        <SettingRow
          key={scope}
          title={title}
          description={`${description} Now: ${backgroundLabel(backgrounds?.[scope] ?? null)}.`}
          action={(
            <button type="button" data-testid={`background-setting-${scope}`} disabled={!workspaceId} onClick={() => setOpen(scope)} className="rounded-[var(--osio-radius-xs)] border border-[var(--osio-border-default)] px-3 py-1 text-sm hover:bg-[var(--osio-bg-hover)] disabled:opacity-50">
              Change
            </button>
          )}
        />
      ))}
      <Modal open={row !== undefined} onClose={() => setOpen(null)} title={row ? `${row.title} background` : "Background"} size="md">
        {row && (
          <LazyBackgroundPicker scope={row.scope} value={backgrounds?.[row.scope] ?? null} authority={`workspace:${workspaceId}`} onChange={(background) => set(row.scope, background)} />
        )}
      </Modal>
    </Section>
  );
}
