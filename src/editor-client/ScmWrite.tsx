// Source Control's writes (groot ADR 0109 U3, WB33/WB34/WB36): stage, unstage and commit, shown only
// while main takes git writes and the folder's owner allowed edits, and pressable only while the
// frame is armed (LF31). Main asks the person in its own box before a commit lands.
import React from "react";

import { Button } from "@osionos/ui/atoms/Button";

import { CODE_BUTTON } from "../features/ide/ui/ExplorerStates";
import { commitMessageProblem, refusalCopy } from "./scmModel";
import type { EditorSession } from "./session";

export type ScmWriter = {
  busy: boolean;
  /** One write, then a fresh read; a refusal becomes the panel's notice. */
  run(op: "gitStage" | "gitUnstage" | "gitCommit", fields: Record<string, unknown>): Promise<Record<string, unknown> | null>;
};

export function useScmWriter(session: EditorSession, rootId: string | null, onDone: () => void, onNotice: (line: string | null) => void): ScmWriter {
  const [busy, setBusy] = React.useState(false);
  const run = React.useCallback<ScmWriter["run"]>(async (op, fields) => {
    if (!rootId) return null;
    setBusy(true);
    onNotice(null);
    try {
      return await session.client.request(op, { root: rootId, ...fields });
    } catch (error) {
      onNotice(refusalCopy(error));
      return null;
    } finally {
      setBusy(false);
      onDone();
    }
  }, [session.client, rootId, onDone, onNotice]);
  return { busy, run };
}

type BoxProps = { writer: ScmWriter; armed: boolean; hasStaged: boolean };

export const ScmCommitBox: React.FC<BoxProps> = ({ writer, armed, hasStaged }) => {
  const [message, setMessage] = React.useState("");
  const [line, setLine] = React.useState<string | null>(null);
  const commit = async () => {
    const problem = commitMessageProblem(message);
    if (problem) return setLine(problem);
    setLine(null);
    const answer = await writer.run("gitCommit", { message });
    if (answer?.committed === true) setMessage("");
    else if (answer?.committed === false) setLine("Not committed.");
  };
  return (
    <div data-scm-commit="" className="flex shrink-0 flex-col gap-1 border-b border-[var(--osio-border-default)] px-2 py-1.5">
      <textarea aria-label="Commit message" placeholder="Message" rows={2} value={message} onChange={(event) => setMessage(event.target.value)} name="scm-commit-message" className="resize-y rounded-sm border border-[var(--osio-border-default)] bg-transparent px-1.5 py-1" />
      <Button size="sm" className={CODE_BUTTON} disabled={!armed || writer.busy || !hasStaged} title={armed ? undefined : "Click inside this panel first"} onClick={() => void commit()}>Commit</Button>
      {line ? <p role="status" className="text-[var(--osio-fg-muted)]">{line}</p> : null}
    </div>
  );
};

type FileButtonProps = { writer: ScmWriter; armed: boolean; rel: string; staged: boolean };

export const ScmStageButton: React.FC<FileButtonProps> = ({ writer, armed, rel, staged }) => (
  <button
    type="button"
    aria-label={`${staged ? "Unstage" : "Stage"} ${rel}`}
    title={staged ? "Unstage" : "Stage"}
    disabled={!armed || writer.busy}
    onClick={() => void writer.run(staged ? "gitUnstage" : "gitStage", { rels: [rel] })}
    className="w-5 shrink-0 rounded-sm font-mono hover:bg-[var(--osio-bg-hover)] disabled:opacity-40"
  >{staged ? "−" : "+"}</button>
);
