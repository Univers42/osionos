// The owner's own apps, as last listed, for readers that cannot wait for the catalogue: the
// launcher settles every lazy source together, so one that asked the network on each open would
// hold all the others back.
// Caveat: after the first answer a reader gets the list as it was at the previous read and the
// fresh one on the next. An app added in another window shows one launcher open late.
// ponytail: the whole catalogue is listed to find the owner's rows; a filter on the route when
// the public catalogue outgrows one answer.

import type { PageEntry } from "@/entities/page";

import { readAppMeta } from "./appMeta";

export interface OwnedAppsDeps {
  /** The catalogue as this account sees it. */
  list: () => Promise<readonly PageEntry[]>;
  /** Who is signed in: another account never reads this one's list. */
  owner: () => string | null;
}

export interface OwnedApps {
  /** A list someone else fetched (the marketplace panel, the Apps desktop) is not fetched twice. */
  remember: (apps: readonly PageEntry[]) => void;
  /** Waits for the catalogue only the first time for this account; a failed listing reads as none. */
  read: () => Promise<readonly PageEntry[]>;
}

export function createOwnedApps({ list, owner }: OwnedAppsDeps): OwnedApps {
  let kept: { owner: string | null; apps: readonly PageEntry[] } | null = null;
  let asking: Promise<void> | null = null;
  const keep = (who: string | null, apps: readonly PageEntry[]) => { kept = { owner: who, apps: apps.filter((app) => readAppMeta(app).custom) }; };
  const ask = (): Promise<void> => {
    const who = owner();
    asking ??= list().then((apps) => keep(who, apps), () => undefined).finally(() => { asking = null; });
    return asking;
  };
  return {
    remember: (apps) => keep(owner(), apps),
    read: async () => {
      if (kept?.owner === owner()) void ask();
      else await ask();
      return kept?.owner === owner() ? kept.apps : [];
    },
  };
}
