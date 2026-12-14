/**
 * Settings > Preferences > Style, in the desktop app on macOS only: the switch for the
 * see-through window. The row is absent wherever main does not offer it, so the web app and
 * the other desktops never show a setting that would do nothing.
 */

import React from 'react';

import { Toggle, useToastStore } from '@/shared/ui';

import { useWindowGlass, type WindowGlassMode } from './model/windowGlass';
import { AppearanceRow } from './ui/AppearanceRow';

const TITLE = 'See-through window';

export const WindowGlassRow: React.FC = () => {
  const glass = useWindowGlass();
  const push = useToastStore((state) => state.push);
  if (!glass) return null;

  const change = (mode: WindowGlassMode) => {
    void glass.change(mode).then((kept) => {
      if (!kept) push({ kind: 'error', title: 'The window did not change', description: 'Wait a moment and flip the switch again.' });
    });
  };

  return (
    <AppearanceRow
      title={TITLE}
      description="Lets a little of your desktop show through the gaps around the panels. Pages, panels and text keep their own ground."
      changed={glass.mode !== 'off'}
      onReset={() => change('off')}
    >
      <Toggle checked={glass.mode === 'thin'} onChange={(on) => change(on ? 'thin' : 'off')} label={TITLE} />
    </AppearanceRow>
  );
};
