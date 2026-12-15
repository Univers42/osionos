// Why a page from a folder opened as a workspace will not take edits (groot ADR 0100, LF43): its
// Markdown holds something the editor would write back differently, so saving it would change what
// the file's author sees elsewhere; or the OS itself refuses the write (os-permissions FP13). The
// desktop decides that per file and refuses the save itself; this only says so before the person types.
import React from "react";
import { Lock } from "lucide-react";

import { usePageStore } from "@/store/usePageStore";

const CARD = "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--osio-radius-control)] border " +
  "border-[var(--osio-border-default)] bg-[var(--osio-bg-subtle)] px-3 py-2 text-sm text-[var(--osio-fg-default)]";

const LOSSY_LINE = "This file opens read-only: it has Markdown this editor would rewrite. Open it from This computer to edit it as text.";
const OS_LINE = "This file is read-only on this computer: your system does not let you change it.";

export const FileReadOnlyNotice: React.FC<{ pageId: string }> = ({ pageId }) => {
  const fileReadOnly = usePageStore((state) => state.pageById(pageId)?.fileReadOnly);
  if (!fileReadOnly) return null;
  return (
    <div className="osionos-page-notice">
      <div role="status" className={CARD}>
        <Lock size={14} aria-hidden className="shrink-0 text-[var(--osio-fg-muted)]" />
        <span className="min-w-[12rem] flex-1">{fileReadOnly === "os_read_only" ? OS_LINE : LOSSY_LINE}</span>
      </div>
    </div>
  );
};
