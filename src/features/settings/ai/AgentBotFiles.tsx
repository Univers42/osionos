/**
 * Hub › Agents › one agent (H4): the viewer's bot files, ticked when attached
 * to this agent. Ticking attaches a file here; unticking returns it to every
 * bot — the file is never deleted from this list (archive it in the Library).
 * Only the viewer's own files are listed: the service lists no one else's.
 */

import React, { useState } from "react";

import { botFileFailure, type BotFile } from "@/features/ai/api/botFilesClient";
import { botFileKind } from "@/features/ai/model/botFileKinds";
import { useBotFilesStore } from "@/features/ai/model/botFilesStore";
import { Checkbox } from "@osionos/ui/primitives/Checkbox";
import { FIELD_LABEL, MCP_TEXT_DANGER_XS, MCP_TEXT_MUTED_XS } from "./aiPanelClasses";

export interface AgentBotFilesProps {
  agentId: string;
  files: readonly BotFile[];
  readOnly?: boolean;
}

function whereWords(file: BotFile, agentId: string): string {
  if (file.agentId === agentId) return "attached here";
  return file.agentId ? `attached to ${file.agentId}` : "every bot";
}

export const AgentBotFiles: React.FC<AgentBotFilesProps> = ({ agentId, files, readOnly = false }) => {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const toggle = async (file: BotFile, on: boolean) => {
    setBusy(true);
    setFailure("");
    try {
      await useBotFilesStore.getState().save({ id: file.id, kind: file.kind, draft: file, agentId: on ? agentId : null });
    } catch (error) {
      setFailure(botFileFailure(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <fieldset data-testid="agent-bot-files" className="flex flex-col items-start gap-1.5">
      <legend className={FIELD_LABEL}>Bot files</legend>
      {files.length === 0 ? (
        <p className={MCP_TEXT_MUTED_XS}>No bot files yet. Make a skill, rule or note from the Library&apos;s New menu.</p>
      ) : null}
      {files.map((file) => (
        <Checkbox
          key={file.id}
          checked={file.agentId === agentId}
          disabled={readOnly || busy}
          onChange={(on) => void toggle(file, on)}
          label={
            <span>
              {botFileKind(file.kind)?.label ?? file.kind}: {file.name}
              <span className={MCP_TEXT_MUTED_XS}> · {whereWords(file, agentId)}</span>
            </span>
          }
        />
      ))}
      {failure ? <p role="alert" className={MCP_TEXT_DANGER_XS}>{failure}</p> : null}
    </fieldset>
  );
};
