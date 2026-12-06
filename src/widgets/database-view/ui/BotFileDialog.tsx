/**
 * A bot file opened from the Library (H4): a row of the Bot files tab, or a new
 * file from the New menu. The editor inside is the whole form; this only names
 * it and finds the file and the bots it can attach to.
 */

import React from "react";
import { Modal } from "@osionos/ui/primitives";

import { botFileKind, type BotFileKind } from "@/features/ai/model/botFileKinds";
import { useBotFilesStore } from "@/features/ai/model/botFilesStore";
import { BotFileEditor } from "@/features/ai/ui/BotFileEditor";
import { libraryBotChoices } from "../model/libraryDatabaseState";

export type BotFileDialogTarget = { fileId: string } | { kind: BotFileKind };

const BotFileDialog: React.FC<{ target: BotFileDialogTarget; onClose: () => void }> = ({ target, onClose }) => {
  const file = useBotFilesStore((state) => ("fileId" in target ? state.files.find((row) => row.id === target.fileId) : undefined));
  const bots = React.useMemo(() => libraryBotChoices() ?? [], []);
  const kind = file?.kind ?? ("kind" in target ? target.kind : null);
  const label = kind ? (botFileKind(kind)?.label ?? kind) : "Bot file";
  const title = file ? `${label}: ${file.slug === file.kind ? label : file.name}` : `New ${label.toLowerCase()}`;
  return (
    <Modal open onClose={onClose} title={title} size="md">
      <div data-testid="bot-file-dialog" className="p-4">
        <p aria-hidden className="osio-h4 pb-3 text-[var(--osio-fg-default)]">{title}</p>
        {kind ? (
          <BotFileEditor file={file} kind={kind} bots={bots} onDone={onClose} />
        ) : (
          <p role="alert" className="text-sm text-[var(--osio-fg-muted)]">This file no longer exists, or you can no longer see it.</p>
        )}
      </div>
    </Modal>
  );
};

export default BotFileDialog;
