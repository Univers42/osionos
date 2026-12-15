// A file main would not show in a web tab (groot ADR 0113 BF44): the reason in a sentence, then the
// owner's two ways on. "Open in editor" shows the bytes as the editor would (hex for a binary file),
// so hex is only ever picked; "Download a copy" asks main to stream it where the owner saves (BF45).
import { FileWarning } from "lucide-react";
import React from "react";

import { Button } from "@osionos/ui/atoms/Button";

import { baseName } from "../features/ide/model/workspacePath";
import { CODE_BUTTON, StateBlock } from "../features/ide/ui/ExplorerStates";
import { NO_ANSWER } from "./desktopHostActions";
import { openLine, refusalLine } from "./diskRefusals";

type Client = { request(op: string, fields: Record<string, unknown>): Promise<unknown> };

/** What a copy request ends in: a line to show, or null when the owner cancelled the save dialog. */
export async function downloadLine(client: Client, at: { root: string; rel: string }): Promise<string | null> {
  let answer: unknown;
  try {
    answer = await client.request("downloadCopy", { root: at.root, rel: at.rel });
  } catch (error) {
    return refusalLine("downloadCopy", error) ?? NO_ANSWER;
  }
  const saved = typeof answer === "object" && answer !== null ? (answer as Record<string, unknown>).saved : undefined;
  if (saved === true) return `Saved a copy of ${baseName(at.rel)}.`;
  return saved === false ? null : NO_ANSWER;
}

type Props = { why: string; name: string; line: string | null; onEditor(): void; onDownload(): void };

export const RefusedNotice: React.FC<Props> = ({ why, name, line, onEditor, onDownload }) => (
  <div className="flex h-full items-center justify-center bg-[var(--osio-code-bg)]">
    <StateBlock
      icon={FileWarning}
      title={name}
      tone="code"
      actions={(
        <>
          <Button size="sm" className={CODE_BUTTON} onClick={onEditor}>Open in editor</Button>
          <Button size="sm" className={CODE_BUTTON} onClick={onDownload}>Download a copy</Button>
        </>
      )}
    >
      <p>{openLine(why)}</p>
      {line && <p role="status">{line}</p>}
    </StateBlock>
  </div>
);
