import { useEffect, useRef, useState } from "react";

import type { PaletteCommand } from "./commands";
import { collectCommands, loadLazySources, type LoadedSources } from "./launcher/registry";
import { commandSources } from "./launcher/sources";
import { withViewCommands } from "./launcher/views";
import type { MenuContext } from "./menuTypes";
import { usePalette } from "./usePalette";
import type { SettingsTable } from "./usePaletteResults";

/**
 * The commands and the ':' settings table a palette searches. The lazy sources load WITH the
 * palette opening, never with the entry chunk; one attempt each, a failure shows as a warning and
 * the other sources keep working.
 */
export function usePaletteSources(ctx: MenuContext): { commands: PaletteCommand[]; inlineSettings: SettingsTable } {
  const [loaded, setLoaded] = useState<LoadedSources | null>(null);
  const paletteOpen = usePalette((state) => state.open);
  const commands = withViewCommands(collectCommands(commandSources(), ctx, loaded ?? {}));

  useEffect(() => {
    if (!paletteOpen || loaded !== null) return;
    void loadLazySources(commandSources()).then(setLoaded);
  }, [paletteOpen, loaded]);

  const [inlineSettings, setInlineSettings] = useState<SettingsTable>("loading");
  const settingsRequested = useRef(false);
  useEffect(() => {
    if (!paletteOpen || settingsRequested.current) return;
    settingsRequested.current = true;
    import("@/features/settings/model/inlineSettings")
      .then((module) => setInlineSettings(module.inlineSettings()))
      .catch(() => {
        console.warn("[top-bar] inline settings failed to load");
        setInlineSettings("failed");
      });
  }, [paletteOpen]);
  return { commands, inlineSettings };
}
