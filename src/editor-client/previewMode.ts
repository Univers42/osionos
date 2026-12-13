// How a Markdown or .omd file opens in the desktop's file tab: on the preview alone, until the
// person picks Code or Split, which is then how every such file opens on this computer.
import type { RawLayoutMode } from "../features/raw-mode/model/rawModeLayout";

const KEY = "osionos.file-preview-mode";
const MODES: readonly string[] = ["code", "split", "preview"];

export function rememberedPreviewMode(storage: Pick<Storage, "getItem"> = localStorage): RawLayoutMode {
  try {
    const kept = storage.getItem(KEY);
    return kept !== null && MODES.includes(kept) ? (kept as RawLayoutMode) : "preview";
  } catch {
    return "preview";
  }
}

export function rememberPreviewMode(mode: RawLayoutMode, storage: Pick<Storage, "setItem"> = localStorage): void {
  try { storage.setItem(KEY, mode); } catch { /* a full or blocked store: the next file opens on the preview */ }
}
