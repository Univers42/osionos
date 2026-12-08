// A rail panel on a phone, in a sheet over the shell: the same lazy component the desktop sidebar mounts.

import React, { Suspense } from "react";

import type { ActivePanel } from "@/shared/config/uiStore";
import { LoadingPane } from "@/shared/ui";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { PANEL_LOADERS } from "@/widgets/activity-rail/ui/panelLoaders";
import { phonePanelItems } from "../model/phonePanels";

const LAZY = Object.fromEntries(
  Object.entries(PANEL_LOADERS).map(([id, load]) => [id, React.lazy(load)]),
) as Partial<Record<ActivePanel, React.LazyExoticComponent<React.ComponentType>>>;

export const PhonePanelSheet: React.FC<{ panel: ActivePanel | null; onClose: () => void }> = ({ panel, onClose }) => {
  const item = phonePanelItems().find((candidate) => candidate.action.panel === panel);
  const Body = panel ? LAZY[panel] : undefined;
  return (
    <BottomSheet open={Boolean(item && Body)} onClose={onClose} title={item?.label ?? ""}>
      <div className="max-h-[75dvh] overflow-y-auto">
        <Suspense fallback={<LoadingPane />}>{Body && <Body />}</Suspense>
      </div>
    </BottomSheet>
  );
};
