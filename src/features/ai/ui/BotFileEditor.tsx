/**
 * The bot-file editor (H4): the markdown of one file — front matter for a
 * skill, rule or command, plain text for notes, style and permissions — the bot
 * it attaches to, the kind's check before any request, and the service's
 * refusal in words. The text stays put on a refusal, so nothing typed is lost.
 */

import React, { useState } from "react";

import { botFileFailure, type BotFile } from "@/features/ai/api/botFilesClient";
import { botFileKind, botFileText, parseBotFile, type BotFileKind } from "@/features/ai/model/botFileKinds";
import { useBotFilesStore } from "@/features/ai/model/botFilesStore";
import { Button, Dropdown, Textarea } from "@/shared/ui";

const ALL_BOTS = "all";
const MUTED = "text-xs text-[var(--osio-fg-muted)]";
const DANGER = "text-xs text-[var(--osio-danger)]";

export interface BotFileEditorProps {
  /** Absent: a new file of `kind`. */
  file?: BotFile;
  kind: BotFileKind;
  /** The bot a new file starts attached to; absent or null: all bots. */
  agentId?: string | null;
  bots: readonly { id: string; name: string }[];
  onDone: () => void;
}

function useBotFileDraft(file: BotFile | undefined, kind: BotFileKind, agentId: string | null) {
  const spec = botFileKind(kind);
  const [text, setText] = useState(() => (file ? botFileText(kind, file) : (spec?.template ?? "")));
  const [bot, setBot] = useState(file ? (file.agentId ?? ALL_BOTS) : (agentId ?? ALL_BOTS));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  return { label: spec?.label ?? kind, text, setText, bot, setBot, busy, setBusy, failure, setFailure };
}

export const BotFileEditor: React.FC<BotFileEditorProps> = ({ file, kind, agentId = null, bots, onDone }) => {
  const state = useBotFileDraft(file, kind, agentId);
  const { draft, problem } = parseBotFile(kind, state.text);
  const options = [{ value: ALL_BOTS, label: "All bots" }, ...bots.map((bot) => ({ value: bot.id, label: bot.name }))];
  if (file?.agentId && !bots.some((bot) => bot.id === file.agentId)) options.push({ value: file.agentId, label: file.agentId });

  const act = async (work: () => Promise<unknown>) => {
    state.setBusy(true);
    state.setFailure("");
    try {
      await work();
      onDone();
    } catch (error) {
      state.setFailure(botFileFailure(error));
    } finally {
      state.setBusy(false);
    }
  };
  const target = state.bot === ALL_BOTS ? null : state.bot;
  const save = () => act(() => useBotFilesStore.getState().save({ id: file?.id, kind, draft, agentId: target }));
  const archive = () => file && act(() => useBotFilesStore.getState().archive(file.id));

  return (
    <form data-testid="bot-file-editor" className="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <Dropdown label="Bot" value={state.bot} options={options} onChange={state.setBot} disabled={state.busy} />
      <Textarea
        name="bot-file-text"
        aria-label={`${state.label} text`}
        value={state.text}
        rows={12}
        className="font-mono text-xs"
        onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) => state.setText(event.target.value)}
      />
      {problem ? <p role="status" data-testid="bot-file-problem" className={MUTED}>{problem}</p> : null}
      {state.failure ? <p role="alert" data-testid="bot-file-failure" className={DANGER}>{state.failure}</p> : null}
      <div className="flex justify-end gap-2">
        {file ? <Button type="button" tone="danger-subtle" disabled={state.busy} onClick={() => void archive()}>Archive</Button> : null}
        <Button type="button" disabled={state.busy} onClick={onDone}>Cancel</Button>
        <Button type="submit" tone="primary" disabled={state.busy || problem !== null}>Save</Button>
      </div>
    </form>
  );
};
