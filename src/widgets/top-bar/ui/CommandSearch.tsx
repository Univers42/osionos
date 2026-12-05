import React, { useMemo } from "react";

import type { SettingsSectionId } from "@/features/settings/model/sections";
import { usePaletteSources } from "../model/usePaletteSources";
import { LauncherBody } from "./LauncherBody";

/** The launcher inline, for the phone shell (no top bar, no overlay): a 44px input, the list below it while focused. */
export const CommandSearch: React.FC<{ onOpenSettings: (section?: SettingsSectionId) => void }> = ({ onOpenSettings }) => {
  const ctx = useMemo(() => ({ openSettings: onOpenSettings }), [onOpenSettings]);
  const { commands, inlineSettings } = usePaletteSources(ctx);
  return <LauncherBody commands={commands} settings={inlineSettings} touch />;
};
