/**
 * One picker tile (H3): the tile is its own `preview` scope, painted through the same CSSOM
 * renderer as the page, so what the tile shows is what the surface will show.
 */

import { useEffect, useRef } from "react";

import type { Background } from "@/shared/lib/background/background";
import { patternTile } from "@/shared/lib/background/patternTiles";
import { appMediaSigner } from "@/shared/lib/media/appMediaSigner";

import { paintScope } from "../model/paintScope";

export interface BackgroundSwatchProps {
  readonly label: string;
  readonly background: Background;
  readonly selected: boolean;
  /** Who signs an uploaded image's preview: the page id or workspace:<id> (HC19). */
  readonly authority: string;
  readonly onSelect: (background: Background) => void;
}

export function BackgroundSwatch({ label, background, selected, authority, onSelect }: BackgroundSwatchProps) {
  const tile = useRef<HTMLButtonElement | null>(null);
  const key = JSON.stringify(background);
  useEffect(() => {
    const element = tile.current;
    if (!element) return undefined;
    let current = true;
    void paintScope(element, "preview", JSON.parse(key) as Background, {
      authority, signer: appMediaSigner, patternTile, isCurrent: () => current,
    });
    return () => { current = false; };
  }, [key, authority]);

  return (
    <button
      ref={tile}
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={selected}
      data-testid="background-swatch"
      onClick={() => onSelect(background)}
      className={`h-12 w-full overflow-hidden rounded-[var(--osio-radius-sm)] border bg-[var(--osio-bg-page)] ${
        selected ? "border-[var(--osio-accent)] ring-2 ring-[var(--osio-accent)]" : "border-[var(--osio-border-default)] hover:border-[var(--osio-border-strong)]"
      }`}
    />
  );
}
