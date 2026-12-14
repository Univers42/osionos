// The page's handle on the desktop app's see-through window (macOS only). Main owns the mode and
// keeps it across launches; its preload mirrors main's answer on <html data-window-glass>, which
// window-glass.css reads. The page asks and shows what main answered. It never writes the mark.

import React from 'react';

export type WindowGlassMode = 'off' | 'thin';

interface WindowGlassBridge {
  supported: boolean;
  get: () => Promise<WindowGlassMode>;
  set: (mode: WindowGlassMode) => Promise<{ ok: boolean; mode: WindowGlassMode }>;
}

type DesktopScope = { osionosDesktop?: { windowGlass?: WindowGlassBridge } };

/** The desktop bridge, only where main says the window can turn see-through. */
export function windowGlassBridge(scope: DesktopScope = globalThis as DesktopScope): WindowGlassBridge | null {
  const glass = scope.osionosDesktop?.windowGlass;
  return glass?.supported ? glass : null;
}

const known = (mode: unknown): WindowGlassMode => (mode === 'thin' ? 'thin' : 'off');

export interface WindowGlass {
  mode: WindowGlassMode;
  /** Asks main for the mode. Resolves false when main refused it or could not keep it; the mode shown is then main's. */
  change: (mode: WindowGlassMode) => Promise<boolean>;
}

/** The window's mode as main reports it, or null where the window cannot turn see-through. */
export function useWindowGlass(): WindowGlass | null {
  const glass = React.useMemo(() => windowGlassBridge(), []);
  const [mode, setMode] = React.useState<WindowGlassMode>('off');

  React.useEffect(() => {
    if (!glass) return undefined;
    let live = true;
    // A main that does not answer reads as off, the mode a window starts in.
    glass.get().then(
      (answer) => { if (live) setMode(known(answer)); },
      () => { if (live) setMode('off'); },
    );
    return () => { live = false; };
  }, [glass]);

  const change = React.useCallback(
    async (next: WindowGlassMode): Promise<boolean> => {
      if (!glass) return false;
      try {
        const answer = await glass.set(next);
        setMode(known(answer.mode));
        return answer.ok;
      } catch {
        return false;
      }
    },
    [glass],
  );

  return glass ? { mode, change } : null;
}
