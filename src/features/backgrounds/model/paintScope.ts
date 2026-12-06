/**
 * Paint one background scope (H3): resolve the photo URL — an upload signed under the scope's
 * authority (a page id, or workspace:<uuid> for workspace-wide ones, HC19), an Unsplash photo
 * hotlinked as stored (HC16) — then hand the layer to the one CSSOM renderer.
 */

import { API_BASE } from "@/shared/api/client";
import { applyBackground, type BackgroundTarget, type RenderScope } from "@/shared/lib/background/applyBackgrounds";
import { backgroundLayer, type Background, type PatternTile } from "@/shared/lib/background/background";
import type { MediaSigner } from "@/shared/lib/media/mediaSigner";
import { signedMediaUrl } from "@/shared/lib/media/useSignedMediaUrl";

export interface PaintContext {
  readonly authority: string;
  readonly signer: MediaSigner;
  readonly patternTile: (id: string) => PatternTile | null;
  /** False once a newer paint of the same scope started; its result is dropped. */
  readonly isCurrent: () => boolean;
}

async function imageUrl(background: Background, context: PaintContext): Promise<string | null> {
  if (background.kind === "unsplash") return background.url;
  if (background.kind !== "media") return null;
  return signedMediaUrl(`${API_BASE}${background.mediaId}`, context.authority, context.signer);
}

export async function paintScope(
  target: BackgroundTarget,
  scope: RenderScope,
  background: Background | null,
  context: PaintContext,
): Promise<void> {
  const url = background ? await imageUrl(background, context) : null;
  if (!context.isCurrent()) return;
  const layer = background ? backgroundLayer(background, { patternTile: context.patternTile, imageUrl: url }) : null;
  applyBackground(target, scope, background, layer);
}
