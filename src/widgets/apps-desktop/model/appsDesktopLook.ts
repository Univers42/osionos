/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appsDesktopLook.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// How the Apps desktop is drawn: the tiles it has always had, or the database kit's own views
// (cards and a table, grouped and searched by the kit). Kept per device.
// The tiles stay the first look until the database one is measured inside the interaction
// budget on the release build (ruling apps-os AO131).

import { create } from "zustand";

import { noticingWriter } from "@/shared/lib/storage-full/noticingWrite";

export type AppsLook = "tiles" | "database";

const STORAGE_KEY = "osionos.apps.look";
const isLook = (value: string | null): value is AppsLook => value === "tiles" || value === "database";

function storedLook(): AppsLook {
  if (globalThis.window === undefined) return "tiles";
  const stored = globalThis.localStorage.getItem(STORAGE_KEY);
  return isLook(stored) ? stored : "tiles";
}

const writeLook = noticingWriter("Apps view");

export const useAppsLook = create<{ look: AppsLook; setLook: (look: AppsLook) => void }>((set) => ({
  look: storedLook(),
  setLook: (look) => {
    if (!isLook(look)) return;
    set({ look });
    writeLook(STORAGE_KEY, look);
  },
}));
