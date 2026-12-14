import { forgetChosenAxes } from '@/shared/config/appearanceChosen';
import { DEFAULT_APPEARANCE, DEFAULT_PALETTE, setThemeMode, updateAppearance } from '@/shared/config/theme';
import { defaultThemeName } from '@/shared/config/defaultLook';

import { choosePalette } from './choosePalette';
import { useThemeLibrary } from './useThemeLibrary';

/**
 * The appearance reset: default axes, palette and mode, then this browser's default theme
 * last, since a palette or mode choice may drop an implicit default theme (useThemeLibrary).
 * Activating it stores the library and caches its variables, so the next first paint is the
 * default too.
 */
export function resetLook(): void {
  updateAppearance(DEFAULT_APPEARANCE);
  forgetChosenAxes();
  choosePalette(DEFAULT_PALETTE);
  setThemeMode('system');
  useThemeLibrary.getState().setActiveTheme(defaultThemeName());
}
