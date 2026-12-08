// Rail panels a phone reaches from the account sheet: those with no bottom tab of their own.
// The rail item is the source of the label and the panel id, so the phone cannot drift from it.

import type { PlatformRole } from "@/features/auth/model/platformRole";
import type { ActivePanel } from "@/shared/config/uiStore";
import { RAIL_GROUPS, visibleRailItems, type RailItem } from "@/widgets/activity-rail/model/railItems";

const PHONE_SHEET_PANELS: ReadonlySet<ActivePanel> = new Set<ActivePanel>(["marketplace"]);

export type PhonePanelItem = RailItem & { action: { kind: "panel"; panel: ActivePanel } };

export function phonePanelItems(role?: PlatformRole | null): PhonePanelItem[] {
  return RAIL_GROUPS.flatMap((group) => visibleRailItems(group, role)).filter(
    (item): item is PhonePanelItem => item.action.kind === "panel" && PHONE_SHEET_PANELS.has(item.action.panel),
  );
}
