import React from 'react';

import { Section } from '../ui/settingsKit';

const link = 'underline underline-offset-2';

/** Third-party work osionos ships, with the credit its licence asks for (H3 HC15). */
export const AboutCredits: React.FC = () => (
  <Section title="About" anchor="about" description="Credits for the artwork osionos ships.">
    <ul className="space-y-2 py-2 text-sm">
      <li data-testid="credit-hero-patterns">
        Background patterns: <a className={link} href="https://heropatterns.com" target="_blank" rel="noreferrer">Hero Patterns</a> by Steve Schoger,
        licensed under <a className={link} href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Modified: recoloured.
      </li>
      <li data-testid="credit-geopattern">
        Geometric patterns after <a className={link} href="https://github.com/jasonlong/geo_pattern" target="_blank" rel="noreferrer">GeoPattern</a> by Jason Long, MIT licence, copyright (c) 2012-2013 Jason Long.
      </li>
      <li>Photos from <a className={link} href="https://unsplash.com/?utm_source=osionos&utm_medium=referral" target="_blank" rel="noreferrer">Unsplash</a>, credited next to each photo.</li>
    </ul>
  </Section>
);
