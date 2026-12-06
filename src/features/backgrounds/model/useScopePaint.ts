/**
 * The two pieces every background host shares (H3): the pattern registry, loaded only once a
 * pattern is actually shown, and one scope painted onto one target element.
 */

import { useEffect, useState } from "react";

import type { RenderScope } from "@/shared/lib/background/applyBackgrounds";
import type { Background, PatternTile } from "@/shared/lib/background/background";
import { appMediaSigner } from "@/shared/lib/media/appMediaSigner";

import { paintScope } from "./paintScope";

export type TileLookup = (id: string) => PatternTile | null;

export function usePatternTiles(backgrounds: ReadonlyArray<Background | null>): TileLookup | null {
  const [tiles, setTiles] = useState<TileLookup | null>(null);
  const needsTiles = backgrounds.some((background) => background?.kind === "pattern");
  useEffect(() => {
    if (!needsTiles || tiles) return;
    void import("@/shared/lib/background/patternTiles").then((module) => setTiles(() => module.patternTile));
  }, [needsTiles, tiles]);
  return tiles;
}

interface ScopePaint {
  readonly target: HTMLElement | null;
  readonly scope: RenderScope;
  readonly background: Background | null;
  readonly authority: string;
  readonly tiles: TileLookup | null;
}

/** Keyed by the value, not the object: a fresh-but-equal background from a store does not repaint. */
export function useScopePaint({ target, scope, background, authority, tiles }: ScopePaint) {
  const key = JSON.stringify(background);
  useEffect(() => {
    if (!target) return;
    let current = true;
    void paintScope(target, scope, JSON.parse(key) as Background | null, {
      authority, signer: appMediaSigner, patternTile: tiles ?? (() => null), isCurrent: () => current,
    });
    return () => { current = false; };
  }, [target, scope, key, authority, tiles]);
}
