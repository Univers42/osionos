/* ************************************************************************** */
/*  RailMoreMenu.tsx — every rail destination that is not drawn on the rail   */
/* ************************************************************************** */

import React, { useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { IconValueView, MenuItem } from "@osionos/ui";
import { cx } from "@osionos/ui/shared/classNames";
import { PopoverMenu } from "@/shared/ui";
import { UnreadBadge } from "@/shared/chat/UnreadBadge";
import type { InstalledEntry } from "@/features/marketplace/model/useInstalledApps";
import type { RailGroup, RailItem } from "../model/railItems";
import { RailIcon } from "./RailIcon";

interface Props {
  groups: readonly RailGroup[];
  /** Installed marketplace apps, listed after the Apps group. */
  apps: readonly InstalledEntry[];
  isActive: (item: RailItem) => boolean;
  badgeOf: (item: RailItem) => number | undefined;
  onRun: (item: RailItem) => void;
  /** The pointer rests on a row or it gets focus: warm the destination's chunk. */
  onIntent: (item: RailItem) => void;
  onOpenApp: (entry: InstalledEntry) => void;
}

interface Row {
  key: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  count?: number;
  onPick: () => void;
  onWarm?: () => void;
}

const nameOf = (label: string, badge = 0) => (badge > 0 ? `${label} (${badge} new)` : label);

/** The rail's "More" entry: a menu of the secondary destinations, grouped as on the rail.
 *  Each row keeps the accessible name its rail icon had; the trigger is active and carries
 *  the summed badge while a destination behind it is active or unread. */
export const RailMoreMenu: React.FC<Props> = ({ groups, apps, isActive, badgeOf, onRun, onIntent, onOpenApp }) => {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const items = groups.flatMap((group) => group.items);
  if (items.length === 0 && apps.length === 0) return null;

  const close = () => setOpen(false);
  const badge = items.reduce((sum, item) => sum + (badgeOf(item) ?? 0), 0);
  const row = ({ key, label, icon, active = false, count, onPick, onWarm }: Row) => (
    <MenuItem
      key={key}
      onPointerEnter={onWarm}
      onFocus={onWarm}
      icon={icon}
      aria-label={nameOf(label, count)}
      aria-current={active ? "page" : undefined}
      className={cx(active && "bg-[var(--osio-accent-subtle)] text-[var(--osio-accent-text)]")}
      onClick={() => {
        onPick();
        close();
      }}
    >
      <span className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <UnreadBadge count={count ?? 0} />
      </span>
    </MenuItem>
  );

  return (
    <div ref={anchorRef} className="w-fit">
      <RailIcon
        label="More"
        Icon={MoreHorizontal}
        active={items.some(isActive)}
        badge={badge}
        menuExpanded={open}
        onClick={() => setOpen((value) => !value)}
      />
      <PopoverMenu anchorRef={anchorRef} open={open} onClose={close} label="More destinations" side="right" animateExit>
        {groups.map((group) => (
          <div key={group.id} role="group" aria-label={group.label}>
            <div aria-hidden="true" className="osio-menu-label">{group.label}</div>
            {group.items.map((item) => row({
              key: item.id,
              label: item.label,
              icon: <item.Icon size={16} aria-hidden="true" />,
              active: isActive(item),
              count: badgeOf(item),
              onPick: () => onRun(item),
              onWarm: () => onIntent(item),
            }))}
            {group.id === "apps" ? apps.map((entry) => row({
              key: entry.identifier,
              label: entry.title,
              icon: <IconValueView value={entry.icon ?? "icon:box"} size={16} />,
              onPick: () => onOpenApp(entry),
            })) : null}
          </div>
        ))}
      </PopoverMenu>
    </div>
  );
};
