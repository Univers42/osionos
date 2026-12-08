/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   SettingsSectionsNav.tsx                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/22 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/22 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The settings sections list, straight from the registry. It is navigation, not
// tabs: the workspace tab strip is the only tabbed control here. Two layout
// roles from the same markup — a vertical column when the pane has room, and a
// horizontal strip above the panel when it does not (container-query variants).
// The 720/719 breakpoints below are the same pair the region uses in
// SettingsView.tsx: Tailwind needs literal class strings, so the two files
// carry the same number and have to change together. The search query filters
// the rows; ↑/↓ (←/→ on the strip) move focus between them and Enter opens one.

import React, { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";

import { recordSettingsAction } from "@/store/settings";
import { SETTINGS_GROUPS, availableSections, sectionsMatching, type SettingsSection, type SettingsSectionId } from "@/features/settings/model/sections";
import { useSettingsNav } from "@/features/settings/model/settingsNav";
import { useH6AttachServed } from "@/features/settings/model/databaseAttachFlag";
import type { StaticPersona } from "@/features/auth";
import { Button } from "@/shared/ui";
import { Avatar } from "@/features/settings/ui/settingsKit";
import { BRAND } from "@/shared/config/brand";

interface SettingsSectionsNavProps {
  section: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
  persona: StaticPersona | null;
}

export const SettingsSectionsNav: React.FC<SettingsSectionsNavProps> = ({ section: active, onSelect, persona }) => {
  const listRef = useRef<HTMLDivElement>(null);
  const query = useSettingsNav((s) => s.query);
  // availableSections() reads the h6Attach flag; subscribing re-renders the list when it flips.
  useH6AttachServed();
  const matching = query.trim() ? sectionsMatching(query) : null;
  const shown = availableSections().filter((entry) => !matching || matching.has(entry.id));

  // A deep link to a section scrolled past the horizontal strip or vertical column edge would
  // open out of sight; scroll the active row back into view when the list overflows horizontally or vertically.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (list.scrollWidth > list.clientWidth || list.scrollHeight > list.clientHeight) {
      list.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [active]);

  function exploreAi() {
    recordSettingsAction("cta_click_ai", { source: "settings_footer" });
    onSelect("ai");
  }

  return (
    <nav
      aria-label="Settings sections"
      className="shrink-0 border-[var(--osio-border-default)] bg-[var(--osio-bg-subtle)] @max-[719px]:border-b @min-[720px]:flex @min-[720px]:w-[240px] @min-[720px]:flex-col @min-[720px]:border-r"
    >
      <div className="@min-[720px]:flex @min-[720px]:min-h-0 @min-[720px]:flex-1 @min-[720px]:flex-col">
        <div ref={listRef} data-settings-list onKeyDown={moveFocus} className="flex gap-1 overflow-x-auto p-2 @min-[720px]:block @min-[720px]:min-h-0 @min-[720px]:flex-1 @min-[720px]:space-y-4 @min-[720px]:overflow-y-auto">
          {SETTINGS_GROUPS.filter((group) => shown.some((entry) => entry.group === group.id)).map((group) => (
            <div key={group.id} data-settings-group className="flex gap-1 @min-[720px]:block">
              <p className="@min-[720px]:block hidden px-2 py-1.5 text-xs font-medium text-[var(--osio-fg-subtle)]">{group.label}</p>
              <div className="flex gap-1 @min-[720px]:block @min-[720px]:space-y-0.5">
                {shown.filter((entry) => entry.group === group.id).map((entry) => (
                  <SectionRow
                    key={entry.id}
                    section={entry}
                    active={entry.id === active}
                    persona={persona}
                    onSelect={onSelect}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        {/* Below the list, never over it: a sticky footer covered the row under it (#224). */}
        <div className="hidden border-t border-[var(--osio-border-default)] bg-[var(--osio-bg-subtle)] p-4 @min-[720px]:block @min-[720px]:shrink-0">
          <Button className="w-full" onClick={exploreAi}>
            <Sparkles size={16} /> Get {BRAND.assistantName}
          </Button>
        </div>
      </div>
    </nav>
  );
};

const FOCUS_STEP: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

// Focus only: arrowing past a row must not open it, or every keypress would
// mount a panel. Enter (the button's own activation) opens it.
function moveFocus(event: React.KeyboardEvent<HTMLDivElement>) {
  const step = FOCUS_STEP[event.key];
  if (step === undefined) return;
  const rows = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-settings-section]")];
  const current = rows.indexOf(document.activeElement as HTMLButtonElement);
  if (current === -1) return;
  event.preventDefault();
  rows[Math.min(rows.length - 1, Math.max(0, current + step))]?.focus();
}

const SectionRow: React.FC<{
  section: SettingsSection;
  active: boolean;
  persona: StaticPersona | null;
  onSelect: (id: SettingsSectionId) => void;
}> = ({ section, active, persona, onSelect }) => (
  <button
    type="button"
    aria-current={active ? "page" : undefined}
    data-settings-section={section.id}
    onClick={() => onSelect(section.id)}
    className={[
      "flex h-8 min-h-[32px] min-w-[24px] shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-2 text-left text-sm @min-[720px]:w-full",
      "pointer-coarse:h-11",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--osio-focus-ring-color)]",
      active
        ? "bg-[var(--osio-bg-muted)] text-[var(--osio-fg-default)]"
        : "text-[var(--osio-fg-muted)] hover:bg-[var(--osio-bg-hover)] hover:text-[var(--osio-fg-default)]",
    ].join(" ")}
  >
    {section.id === "profile"
      ? <Avatar value={persona?.emoji} label={persona?.name} size={22} />
      : <span className="flex h-5 w-5 items-center justify-center">{React.createElement(section.icon, { size: 16 })}</span>}
    <span className="truncate">{section.id === "profile" ? persona?.name ?? section.label : section.label}</span>
  </button>
);
