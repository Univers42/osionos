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

import { useSyncExternalStore } from "react";

import { readCurrentAppearance, subscribeAppearance } from "@/shared/config/theme";
import { CLASSIC_LAYER } from "@/shared/file-kinds/packs/classic";
import { EMOJI_LAYER } from "@/shared/file-kinds/packs/emoji";
import type { FileIconVariant } from "@/shared/file-kinds/settings";
import type { FileIconLayer } from "@/shared/file-kinds/types";

export interface FileIconLook {
  readonly layers: readonly FileIconLayer[];
  readonly variant: FileIconVariant;
  /** forced-colors is active: draw the Classic glyph in currentColor, no accent (FI-10). */
  readonly plainInk: boolean;
}

// Caveat: each origin holds its own layer until reload. A failed chunk leaves
// Classic visible and the next subscription can retry.
let modernLayer: FileIconLayer | null = null;
let modernLoading: Promise<void> | undefined;
const listeners = new Set<() => void>();

function subscribeModern(listener: () => void): () => void {
  listeners.add(listener);
  if (!modernLayer) {
    modernLoading ??= import("@/shared/file-kinds/packs/modern/index").then((module) => {
      modernLayer = module.MODERN_LAYER;
      listeners.forEach((notify) => notify());
    }, () => { modernLoading = undefined; });
  }
  return () => { listeners.delete(listener); };
}

const readModern = () => modernLayer;
const noLayer = () => null;
const idle = () => () => undefined;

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
 * In the files frame the appearance store reads that origin's own storage (defaults
 * until unit 2 feeds the choice over the frame port, FI-16).
 */
export function useFileIcons(): FileIconLook {
  const appearance = useSyncExternalStore(subscribeAppearance, readCurrentAppearance, readCurrentAppearance);
  const forcedColors = useSyncExternalStore(subscribeForcedColors, readForcedColors, () => false);
  const { pack, variant } = appearance.fileIcons;
  const modern = useSyncExternalStore(pack === "modern" && !forcedColors ? subscribeModern : idle, readModern, noLayer);

  if (forcedColors) return { layers: [CLASSIC_LAYER], variant: "colour", plainInk: true };
  if (pack === "classic") return { layers: [CLASSIC_LAYER], variant, plainInk: false };
  if (pack === "emoji") return { layers: [EMOJI_LAYER], variant, plainInk: false };
  return { layers: modern ? [modern, CLASSIC_LAYER] : [CLASSIC_LAYER], variant, plainInk: false };
}
