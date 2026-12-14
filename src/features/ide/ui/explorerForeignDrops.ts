// A row dragged from one frame of the desktop window onto another (groot machines-writes MW69-MW76).
// The row carries only a nonce under DRAG_TOKEN_MIME; main holds what it names and redeems it once.
// A target reads the flavour list over a drag (MW73) and the nonce only on a person's drop (MW72).
import type { ExplorerDrags } from "./explorerContext";

export const DRAG_TOKEN_MIME = "application/x-asap-drag";

type DropLike = { isTrusted: boolean; altKey: boolean; dataTransfer: { getData(flavour: string): string } };

/** What a row's dragstart allows: a copy too, where a drop may land in another frame. */
export const effectsOf = (drags: ExplorerDrags): "copyMove" | "move" => (drags.foreign ? "copyMove" : "move");

/** Whether a drag whose flavours are `types` comes from another frame and may land here. */
export function takesForeign(drags: ExplorerDrags, types: readonly string[]): boolean {
  return types.includes(DRAG_TOKEN_MIME) && drags.foreign?.accepts() === true;
}

/** Hands a person's drop of a foreign row to main, Alt for a copy; false when it is not one to take. */
export function dropForeign(drags: ExplorerDrags, event: DropLike, toDir: string): boolean {
  const token = event.dataTransfer.getData(DRAG_TOKEN_MIME);
  if (!token || !event.isTrusted || !drags.foreign?.accepts()) return false;
  return drags.foreign.drop(token, toDir, event.altKey);
}
