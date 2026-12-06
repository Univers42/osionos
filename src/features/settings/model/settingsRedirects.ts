// Section ids that no longer exist, kept resolvable (HC60). A saved link, a stored
// home button or a menu written before a split names the old id; it lands on the
// new section that owns the anchor it named, or on the first one when it named none.

import { findSection, SETTINGS_SECTIONS, type SettingsSectionId } from "./sections";

/** A retired id → the sections it split into; the first is where a bare link lands.
 *  A Map, not an object literal: a URL-supplied "__proto__" must not find a prototype. */
const SPLIT_SECTIONS: ReadonlyMap<string, readonly SettingsSectionId[]> = new Map([
  ["preferences", ["appearance", "motion", "editing", "privacy"]],
]);

export interface SettingsTarget {
  section: SettingsSectionId;
  /** Only set when the anchor belongs to the section. */
  anchor?: string;
}

function ownedTarget(section: SettingsSectionId, anchor: string | undefined): SettingsTarget | null {
  const owner = findSection(section);
  if (!owner) return null;
  const owns = anchor !== undefined && owner.anchors.some((candidate) => candidate.id === anchor);
  return owns ? { section: owner.id, anchor } : { section: owner.id };
}

/** Where a (possibly retired) section id and anchor land now, or null when the
 *  id names nothing. An anchor of another section is dropped, not honoured. */
export function resolveSettingsTarget(section: string, anchor?: string): SettingsTarget | null {
  const split = SPLIT_SECTIONS.get(section);
  if (!split) return ownedTarget(section as SettingsSectionId, anchor);
  const owner = split.find((id) => findSection(id)?.anchors.some((candidate) => candidate.id === anchor));
  return ownedTarget(owner ?? split[0], anchor);
}

/** The first of `anchors` that some section lists, with that section: how a row
 *  that moved to another panel is reached from the one that links to it. */
export function findAnchorTarget(anchors: readonly string[]): SettingsTarget | null {
  for (const anchor of anchors) {
    const owner = SETTINGS_SECTIONS.find((section) => section.anchors.some((candidate) => candidate.id === anchor));
    if (owner) return { section: owner.id, anchor };
  }
  return null;
}
