/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useFileIcons.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect, useSyncExternalStore } from "react";

import { readLibrary, requestModern, subscribeIcons } from "@/shared/file-kinds/userPacks/library";
import { CLASSIC_LAYER } from "@/shared/file-kinds/packs/classic";
import type { FileIconVariant } from "@/shared/file-kinds/settings";
import type { FileIconLayer } from "@/shared/file-kinds/types";

export interface FileIconLook {
  readonly layers: readonly FileIconLayer[];
  readonly variant: FileIconVariant;
  /** forced-colors is active: draw the Classic glyph in currentColor, no accent (FI-10). */
  readonly plainInk: boolean;
}

const FORCED_COLORS = "(forced-colors: active)";

function subscribeForcedColors(listener: () => void): () => void {
  if (typeof globalThis.matchMedia !== "function") return () => undefined;
  const query = globalThis.matchMedia(FORCED_COLORS);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

const readForcedColors = (): boolean =>
  typeof globalThis.matchMedia === "function" && globalThis.matchMedia(FORCED_COLORS).matches;

/**
 * The icon look for the explorer rows: the ordered layers the resolver searches, the
 * colour/mono variant, and whether forced-colors pins the Classic glyph (FI-10).
 * FI-7: until the Modern table chunk resolves, rows draw today's lucide glyph in the
 * identical 22 px box — no flash of missing icons, no layout shift.
 */
export function useFileIcons(): FileIconLook {
  const { layers, variant, needsModern } = useSyncExternalStore(subscribeIcons, readLibrary, readLibrary);
  const forcedColors = useSyncExternalStore(subscribeForcedColors, readForcedColors, () => false);
  useEffect(() => {
    if (needsModern && !forcedColors) requestModern();
  }, [needsModern, forcedColors]);
  if (forcedColors) return { layers: [CLASSIC_LAYER], variant: "colour", plainInk: true };
  return { layers, variant, plainInk: false };
}
