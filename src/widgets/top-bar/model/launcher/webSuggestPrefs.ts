/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   webSuggestPrefs.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// ADR 0114 LS24–LS25: web suggestions are on by default, and the owner's "off" and the record
// that the notice was shown live on this device only. They are never synced or kept per account:
// the notice is about what leaves this machine, so only this machine can have seen it.

type PrefsStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const OFF_KEY = "osionos:launcher:web-suggest:off";
const NOTICED_KEY = "osionos:launcher:web-suggest:noticed";

export interface WebSuggestSettings {
  readonly off: boolean;
  readonly noticed: boolean;
}

export interface WebSuggestPrefs {
  get(): WebSuggestSettings;
  subscribe(listener: () => void): () => void;
  setOff(off: boolean): void;
  markNoticed(): void;
}

function readFlag(storage: PrefsStorage | null, key: string): boolean {
  try {
    return storage?.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(storage: PrefsStorage | null, key: string, on: boolean): void {
  try {
    if (on) storage?.setItem(key, "1");
    else storage?.removeItem(key);
  } catch {
    // A blocked storage keeps the choice for this session only (held in `current`).
  }
}

export function createWebSuggestPrefs(storage: PrefsStorage | null): WebSuggestPrefs {
  let current: WebSuggestSettings = { off: readFlag(storage, OFF_KEY), noticed: readFlag(storage, NOTICED_KEY) };
  const listeners = new Set<() => void>();
  const change = (next: WebSuggestSettings) => {
    if (next.off === current.off && next.noticed === current.noticed) return;
    current = next;
    for (const listener of listeners) listener();
  };
  return {
    get: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setOff(off) {
      writeFlag(storage, OFF_KEY, off);
      change({ ...current, off });
    },
    markNoticed() {
      writeFlag(storage, NOTICED_KEY, true);
      change({ ...current, noticed: true });
    },
  };
}

export const webSuggestPrefs = createWebSuggestPrefs(globalThis.localStorage ?? null);
