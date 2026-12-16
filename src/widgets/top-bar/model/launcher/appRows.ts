// The owner's apps as launcher rows (Apps OS): "open <name>" from the search bar. Data only: what
// opening does comes in from sources.ts, and a row carries the app's id, never its address (LC21).

import type { PaletteCommand } from "../commands";

export interface AppRowSources {
  /** The owner's own apps that still have an address that opens; `host` is what the address shows as. */
  owned: readonly { id: string; title: string; host: string }[];
  /** Public apps this account installed and keeps active. */
  installed: readonly { identifier: string; title: string }[];
  openOwned: (id: string) => void;
  openInstalled: (identifier: string) => void;
}

const APP_WORDS = ["app", "launch", "start"];

export function appRows({ owned, installed, openOwned, openInstalled }: AppRowSources): PaletteCommand[] {
  return [
    ...owned.map((app): PaletteCommand => ({ id: `apps.open.${app.id}`, label: `Open ${app.title}`, group: "Apps", keywords: [...APP_WORDS, app.host], run: () => openOwned(app.id) })),
    ...installed.map((app): PaletteCommand => ({ id: `apps.open.${app.identifier}`, label: `Open ${app.title}`, group: "Apps", keywords: APP_WORDS, run: () => openInstalled(app.identifier) })),
  ];
}
