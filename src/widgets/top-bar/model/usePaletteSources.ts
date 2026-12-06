import { useEffect, useRef, useState } from "react";

import type { PaletteCommand } from "./commands";
import { collectCommands, loadLazySources, type LoadedSources } from "./launcher/registry";
import { withCheckedAliases, type LauncherAlias } from "./launcher/launcherPrefs";
import { commandSources, loadLauncherAliases } from "./launcher/sources";
import { withViewCommands } from "./launcher/views";
import type { MenuContext } from "./menuTypes";
import { usePalette } from "./usePalette";
import type { SettingsTable } from "./usePaletteResults";

/**
 * The commands and the ':' settings table a palette searches. The lazy sources load WITH the
 * palette opening, never with the entry chunk, and again on every open (a new AI command file,
 * alias or automation shows next time); the previous rows stay until the new ones settle. A
 * failing source shows as a warning and the other sources keep working. Every alias, declared
 * or per account, passes the same check (HC39).
 */
export function usePaletteSources(ctx: MenuContext): { commands: PaletteCommand[]; inlineSettings: SettingsTable } {
  const [loaded, setLoaded] = useState<LoadedSources | null>(null);
  const [userAliases, setUserAliases] = useState<readonly LauncherAlias[]>([]);
  const paletteOpen = usePalette((state) => state.open);
  const commands = withViewCommands(withCheckedAliases(collectCommands(commandSources(), ctx, loaded ?? {}), userAliases));

  useEffect(() => {
    if (!paletteOpen) return;
    let current = true;
    void loadLazySources(commandSources()).then((next) => { if (current) setLoaded(next); });
    loadLauncherAliases()
      .then((next) => { if (current) setUserAliases(next); })
      .catch(() => console.warn("[top-bar] launcher aliases failed to load"));
    return () => { current = false; };
  }, [paletteOpen]);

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
