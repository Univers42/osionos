// Settings > Motion: how pages, menus and dialogs move. Appearance axes, so it reads
// the same appearance store as the Appearance panel and needs no hydration.

import React from 'react';

import { useAppearance } from '@/features/theme/AppearanceControls';
import { MotionControls } from '@/features/theme/MotionControls';
import { Section } from '../ui/settingsKit';

export const MotionPanel: React.FC = () => {
  const [appearance, change] = useAppearance();
  return (
    <Section title="Motion" anchor="motion" description="How pages and menus move, and how fast. A choice here overrides the theme's own motion.">
      <MotionControls appearance={appearance} onChange={change} />
    </Section>
  );
};
