/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   FileIconSettings.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";

import type { Appearance } from "@/shared/config/theme";
import {
  DEFAULT_FILE_ICONS,
  FILE_ICON_PACKS,
  FILE_ICON_PACK_LABELS,
  FILE_ICON_VARIANTS,
  FILE_ICON_VARIANT_LABELS,
} from "@/shared/file-kinds/settings";
import { AppearanceRow } from "@/features/theme/ui/AppearanceRow";
import { Segmented } from "@/features/theme/ui/Segmented";
import { Section } from "../ui/settingsKit";

const PACK_OPTIONS = FILE_ICON_PACKS.map((pack) => ({ value: pack, label: FILE_ICON_PACK_LABELS[pack] }));
const VARIANT_OPTIONS = FILE_ICON_VARIANTS.map((variant) => ({ value: variant, label: FILE_ICON_VARIANT_LABELS[variant] }));

/** Settings › Appearance › File icons (FI-17, FI-21): the pack and the variant, one
 *  control away from the Modern default. Uploads and per-extension overrides are unit 2. */
export const FileIconSettings: React.FC<{ appearance: Appearance; onChange: (patch: Partial<Appearance>) => void }> = ({ appearance, onChange }) => {
  const icons = appearance.fileIcons;
  const set = (patch: Partial<typeof icons>) => onChange({ fileIcons: { ...icons, ...patch } });
  return (
    <Section title="File icons" anchor="file-icons" description="The icons the file explorer draws for each file and folder.">
      <AppearanceRow
        title="Icon pack"
        description="Modern uses file types and folder names. Choose Classic for outlines or Emoji for symbols."
        changed={icons.pack !== DEFAULT_FILE_ICONS.pack}
        onReset={() => set({ pack: DEFAULT_FILE_ICONS.pack })}
      >
        <Segmented label="Icon pack" value={icons.pack} options={PACK_OPTIONS} onChange={(pack) => set({ pack })} />
      </AppearanceRow>
      <AppearanceRow
        title="Colour"
        description="Monochrome draws every icon in the text colour, for any theme or contrast need."
        changed={icons.variant !== DEFAULT_FILE_ICONS.variant}
        onReset={() => set({ variant: DEFAULT_FILE_ICONS.variant })}
      >
        <Segmented label="Colour" value={icons.variant} options={VARIANT_OPTIONS} onChange={(variant) => set({ variant })} />
      </AppearanceRow>
    </Section>
  );
};
