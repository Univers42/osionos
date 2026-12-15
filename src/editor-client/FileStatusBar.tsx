import { NotebookText } from "lucide-react";

import type { PreviewFlavor } from "../features/ide/model/markdownPreview";
import { PreviewModeToggle } from "../features/ide/ui/MarkdownPreviewSplit";
import type { RawLayoutMode } from "../features/raw-mode/model/rawModeLayout";
import { SAVE_WORDS, type SaveState } from "./SaveNotice";

// The status bar is 24px tall, so its buttons are 20px, not the code card's 24px.
const BAR_BTN = "inline-flex h-5 shrink-0 items-center gap-1 rounded-[var(--osio-radius-control)] px-1.5 " +
  "hover:bg-[var(--osio-code-btn-hover)] hover:text-[var(--osio-code-fg)]";

export type FileStatusBarProps = {
  rel: string;
  saveState: SaveState;
  status: { line: number; col: number };
  languageLabel: string;
  flavor: PreviewFlavor | null;
  preview: { mode: RawLayoutMode; setMode: (mode: RawLayoutMode) => void };
  /** Set only while the file can be written: "Edit as page" opens it as a page of this folder. */
  onEditAsPage: (() => void) | null;
  onHex: () => void;
};

export function FileStatusBar({ rel, saveState, status, languageLabel, flavor, preview, onEditAsPage, onHex }: FileStatusBarProps) {
  return (
    <div className="flex h-6 shrink-0 items-center gap-3 border-t border-[var(--osio-code-border)] px-3 text-xs text-[var(--osio-code-comment,var(--osio-code-fg))]">
      <span className="min-w-0 flex-1 truncate" title={rel}>{rel}</span>
      <span role="status">{SAVE_WORDS[saveState]}</span>
      <span>Ln {status.line}, Col {status.col}</span>
      {onEditAsPage && flavor === "omd" && <button type="button" className={BAR_BTN} title="Write in the document itself, as a page of this folder" onClick={onEditAsPage}><NotebookText size={12} aria-hidden /> Edit as page</button>}
      {flavor !== null && <PreviewModeToggle mode={preview.mode} onMode={preview.setMode} buttonClass={BAR_BTN} />}
      <button type="button" className={BAR_BTN} title="Its bytes as saved on disk, read-only; unsaved edits stay here" onClick={onHex}>Hex</button>
      <span>{languageLabel}</span>
    </div>
  );
}
