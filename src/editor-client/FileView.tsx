// One file from a folder on this computer, in Monaco, on the node's own page. Nothing here reaches
// the page store, the bridge or a language server outside this frame: the disk stays on the disk
// (F2); in the desktop edition only the in-frame services' problems leave it. A save carries
// the hash of what was loaded, so a file changed by the terminal beside it is a choice for the
// person, never a silent overwrite (F13); a file changed while nothing is unsaved simply reloads.
// In the desktop files edition the editor takes keys only once armed (editorArm.ts, ADR 0099 LF31),
// and only text the person typed while armed is ever sent to the disk.
import { FileWarning, NotebookText } from "lucide-react";
import React from "react";

import { languageForFileName } from "../features/ide/model/ideLanguages";
import { previewFlavorOf } from "../features/ide/model/markdownPreview";
import { MarkdownDocument } from "../features/ide/ui/MarkdownDocument";
import { MarkdownPreviewSplit, PreviewModeToggle, useMarkdownPreview } from "../features/ide/ui/MarkdownPreviewSplit";
import { replaceEditorText, useMonacoEditor, type EditorStatus } from "../features/ide/ui/useMonacoEditor";
import "../features/ide/ui/monacoEditor.css";
import { detectContent } from "../features/ide/vfs/detectContent";
import { sha256Hex } from "../features/ide/vfs/diskBytes";
import type { DiskProvider } from "../features/ide/vfs/diskProvider";
import { textToBytes } from "../features/ide/vfs/bytes";
import { EDITOR_TITLE } from "../features/machines/model/editorFrameProtocol";
import { StateBlock } from "../features/ide/ui/ExplorerStates";
import { useFileArm, type EditorArm } from "./editorArm";
import { editorLock, useOsReadOnly } from "./fileWritable";
import { FILE_INTERRUPTED, fileGoneCopy } from "./desktopSession";
import { createDiskOps } from "./diskOps";
import { useFileEditorActions } from "./fileEditorActions";
import { readRetryingInterrupted } from "./fileReadRetry";
import { FILES_REMOVED, type DiskFile } from "./fileKeys";
import { RefusedNotice, downloadLine } from "./RefusedNotice";
import { BytesView } from "./BytesView";
import { failureOf, isMissing, pathOf, readBytes, readFile, type Load, type Loaded } from "./fileLoad";
import { useFileReveal } from "./fileReveal";
import { usePlace } from "./fileTabPlace";
import { useFileProblems } from "./useFileProblems";
import { openAsPage } from "./pageOfFile";
import { rememberPreviewMode, rememberedPreviewMode } from "./previewMode";
import { SAVE_WORDS, SaveNotice, afterAllowEdits, isRootGone, lockedLine, saveStateOf, shownSaveState, type SaveState } from "./SaveNotice";
import type { EditorSession } from "./session";

// The status bar is 24px tall, so its buttons are 20px, not the code card's 24px.
const BAR_BTN = "inline-flex h-5 shrink-0 items-center gap-1 rounded-[var(--osio-radius-control)] px-1.5 " +
  "hover:bg-[var(--osio-code-btn-hover)] hover:text-[var(--osio-code-fg)]";

const baseOf = (rel: string): string => rel.split("/").at(-1) ?? rel;
const lockOf = (osReadOnly: boolean, phase: EditorArm["phase"]) => {
  const { readOnly, message } = editorLock({ osReadOnly, phase });
  return { readOnly, readOnlyMessage: { value: message } };
};
const parentOf = (rel: string): string => rel.split("/").slice(0, -1).join("/");

// The notice line is the App's, so a tab menu's host item can answer in it as well as this editor can.
type Notice = { notice: string | null; onNotice(line: string | null): void };

const Editor: React.FC<Notice & { session: EditorSession; provider: DiskProvider; file: DiskFile; fileKey: string; loaded: Loaded; gone: boolean; onHex: (bytes: Uint8Array) => void }> = ({ session, provider, file, fileKey, loaded, gone, notice, onNotice, onHex }) => {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const hash = React.useRef(loaded.hash);
  const savedVersion = React.useRef(0);
  const gated = session.desktop === true;
  const { phase, getPhase, subscribe } = useFileArm(gated, fileKey);
  const armedRef = React.useRef(phase === "ARMED");
  const { osReadOnly, refresh, refused } = useOsReadOnly(provider, file);
  // True once the buffer holds a change made while armed; text that never passed the gate is never saved.
  const personEdited = React.useRef(false);
  const [status, setStatus] = React.useState<EditorStatus>({ line: 1, col: 1, lines: 1 });
  const [saveState, setSaveState] = React.useState<SaveState>("saved");
  // The place a read or a save found missing; the tab says its file is gone while it still means it.
  const [missingAt, setMissingAt] = React.useState<string | null>(null);
  // The OS answer leads; a refusal's stale osReadOnly word lifts once the stat says writable again.
  const saveShown: SaveState = osReadOnly ? "osReadOnly" : saveState === "osReadOnly" ? "saved" : saveState;
  const shown = shownSaveState({ gone, missingAt, rel: file.rel, saveState: saveShown });
  const language = languageForFileName(baseOf(file.rel), /^.*/.exec(loaded.text)?.[0]);
  // The editor's model keeps the name it opened under: a file moved while open keeps its text and its undo.
  const [uri] = React.useState(() => pathOf(file).uri);
  const flavor = previewFlavorOf(baseOf(file.rel), language.id);
  // Stable per file: the preview restarts its text whenever this function changes.
  const readInitialText = React.useCallback(() => loaded.text, [loaded.text]);
  // The desktop shows a document as the document first; Code and Split are a choice it remembers.
  const [openingMode] = React.useState(() => (gated && flavor !== null ? rememberedPreviewMode() : "code"));
  const preview = useMarkdownPreview(flavor, readInitialText, openingMode);
  React.useEffect(() => { if (gated && flavor !== null) rememberPreviewMode(preview.mode); }, [gated, flavor, preview.mode]);
  const showHex = React.useCallback(() => {
    void readBytes(provider, file).then(onHex, () => onNotice("The file's bytes could not be read for the hex view."));
  }, [provider, file, onHex, onNotice]);
  const editAsPage = React.useCallback(() => { void openAsPage(session, file).then(onNotice); }, [session, file, onNotice]);
  const previewText = preview.onText;
  const onText = React.useCallback((text: string) => {
    if (armedRef.current) personEdited.current = true;
    previewText?.(text);
  }, [previewText]);

  const announce = React.useCallback((dirty: boolean) => {
    session.link.tell({ type: EDITOR_TITLE, key: fileKey, title: baseOf(file.rel), dirty });
  }, [session.link, fileKey, file.rel]);

  const editorHandle = React.useRef<ReturnType<typeof useMonacoEditor> | null>(null);
  // Main's locking line, kept beside the "locked" state it explains.
  const [lockedBy, setLockedBy] = React.useState<string | null>(null);
  const write = React.useCallback(async (text: string, expect: string) => {
    if (gated && !personEdited.current) return;
    if (osReadOnly) return;
    const bytes = textToBytes(text);
    setSaveState("saving");
    try {
      await provider.saveOver(file.rel, bytes, expect);
      hash.current = await sha256Hex(bytes);
      savedVersion.current = editorHandle.current?.current?.getModel()?.getAlternativeVersionId() ?? 0;
      setSaveState("saved");
      announce(false);
    } catch (error) {
      setLockedBy(lockedLine(error));
      setSaveState(saveStateOf(error));
      refused(error);
      if (gated && isMissing(error)) setMissingAt(file.rel);
    }
  }, [gated, provider, file.rel, announce, osReadOnly, refused]);

  const editorRef = useMonacoEditor(hostRef, {
    pageId: fileKey,
    blockId: "file",
    monacoId: language.monacoId,
    uri,
    readInitialText,
    onText,
    onSave: (text) => { void write(text, hash.current); },
    onStatus: (next) => {
      setStatus(next);
      const version = editorRef.current?.getModel()?.getAlternativeVersionId();
      if (version !== undefined && savedVersion.current === 0) savedVersion.current = version;
      else if (version !== undefined && version !== savedVersion.current) announce(true);
    },
    onRun: () => undefined,
    onFormat: () => undefined,
  });
  React.useEffect(() => { editorHandle.current = editorRef; }, [editorRef]);
  useFileProblems({ enabled: gated, editorRef, link: session.link, fileKey, uri: pathOf(file).uri, name: baseOf(file.rel) });
  useFileReveal(editorRef);
  useFileEditorActions(editorRef, { session, file, fileKey, tell: onNotice });
  React.useEffect(() => {
    const sync = () => {
      const current = getPhase();
      armedRef.current = current === "ARMED";
      editorRef.current?.updateOptions(lockOf(osReadOnly, current));
    };
    sync();
    return subscribe(sync);
  }, [getPhase, subscribe, osReadOnly, editorRef]);
  const focusEditor = React.useCallback(() => editorHandle.current?.current?.focus(), []);
  const takeDisk = React.useCallback(async () => {
    const fresh = await readFile(provider, file).catch(() => null);
    const instance = editorHandle.current?.current;
    if (!fresh || "bytes" in fresh || !instance) return;
    hash.current = fresh.hash;
    // A read-only editor refuses even this edit, so the gate is lifted for the disk's own text.
    instance.updateOptions({ readOnly: false });
    replaceEditorText(instance, fresh.text);
    instance.updateOptions(lockOf(osReadOnly, getPhase()));
    personEdited.current = false;
    savedVersion.current = instance.getModel()?.getAlternativeVersionId() ?? 0;
    setSaveState("saved");
    announce(false);
  }, [provider, file, announce, osReadOnly, getPhase]);

  // A terminal beside this editor changes the file: follow it while nothing here is unsaved. A
  // delete the tree sent is said on the frames' channel, so the tab looks again then too.
  React.useEffect(() => {
    let stop: (() => void) | null = null;
    let gone = false;
    const onChange = () => {
      refresh();
      void readFile(provider, file).then((fresh) => {
        setMissingAt((at) => (at === file.rel ? null : at));
        if ("bytes" in fresh || fresh.hash === hash.current) return;
        const model = editorRef.current?.getModel();
        const clean = model?.getAlternativeVersionId() === savedVersion.current;
        if (clean) void takeDisk();
        else setSaveState("conflict");
      }).catch((error: unknown) => { if (gated && isMissing(error)) setMissingAt(file.rel); });
    };
    const onPeers = (event: MessageEvent) => { if (event.data?.type === FILES_REMOVED) onChange(); };
    session.peers.addEventListener("message", onPeers);
    // A chmod between the first stat and the watch going live sends no change: ask once more then.
    void provider.follow(parentOf(file.rel), onChange).then((answer) => { if (gone) answer(); else { stop = answer; refresh(); } }).catch(() => undefined);
    return () => { gone = true; stop?.(); session.peers.removeEventListener("message", onPeers); };
  }, [gated, session.peers, provider, file, editorRef, takeDisk, refresh]);

  // A rename keeps the tab and its text; its title follows the new name, as dirty as it was.
  const named = React.useRef(file.rel);
  React.useEffect(() => {
    if (named.current === file.rel) return;
    named.current = file.rel;
    const version = editorHandle.current?.current?.getModel()?.getAlternativeVersionId();
    announce(version !== undefined && version !== savedVersion.current);
  }, [file.rel, announce]);

  // The desktop never saves blind (LF35): keeping mine means saving over the disk as it is now.
  const keepMine = React.useCallback(async () => {
    const text = editorHandle.current?.current?.getValue() ?? "";
    if (!gated) return write(text, "any");
    const fresh = await readFile(provider, file).catch(() => null);
    if (!fresh || "bytes" in fresh) return setSaveState("failed");
    return write(text, fresh.hash);
  }, [gated, write, provider, file]);

  // Main asks the person in its own box; only their yes there makes the folder take saves.
  const allowEdits = React.useCallback(async () => {
    const answer: unknown = await session.client.request("allowEdits", { root: file.root }).catch((error: unknown) => error);
    const next = afterAllowEdits(answer);
    if (next === "save") await write(editorHandle.current?.current?.getValue() ?? "", hash.current);
    if (next === "locked") {
      setLockedBy(lockedLine(answer));
      setSaveState("locked");
    }
  }, [session.client, file.root, write]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--osio-code-bg)] text-[var(--osio-code-fg)]">
      <SaveNotice state={shown} refusal={lockedBy ?? undefined} onKeepMine={() => void keepMine()} onTakeDisk={() => void takeDisk()} onAllowEdits={() => void allowEdits()} />
      {notice !== null && <button type="button" role="status" title="Dismiss" onClick={() => onNotice(null)} className="shrink-0 border-b border-[var(--osio-code-border)] px-3 py-1.5 text-left text-xs">{notice}</button>}
      <MarkdownPreviewSplit
        flavor={flavor}
        mode={preview.mode}
        onToggle={preview.toggle}
        focusEditor={focusEditor}
        preview={<MarkdownDocument key={uri} source={preview.source} images="alt" />}
      >
        <div ref={hostRef} className="h-full min-h-0 overflow-hidden" />
      </MarkdownPreviewSplit>
      <div className="flex h-6 shrink-0 items-center gap-3 border-t border-[var(--osio-code-border)] px-3 text-xs text-[var(--osio-code-comment,var(--osio-code-fg))]">
        <span className="min-w-0 flex-1 truncate" title={file.rel}>{file.rel}</span>
        <span role="status">{SAVE_WORDS[shown]}</span>
        <span>Ln {status.line}, Col {status.col}</span>
        {gated && flavor === "omd" && <button type="button" className={BAR_BTN} title="Write in the document itself, as a page of this folder" onClick={editAsPage}><NotebookText size={12} aria-hidden /> Edit as page</button>}
        {flavor !== null && <PreviewModeToggle mode={preview.mode} onMode={preview.setMode} buttonClass={BAR_BTN} />}
        <button type="button" className={BAR_BTN} title="Its bytes as saved on disk, read-only; unsaved edits stay here" onClick={showHex}>Hex</button>
        <span>{language.label}</span>
      </div>
    </div>
  );
};

const Message: React.FC<{ title: string; children?: React.ReactNode }> = ({ title, children }) => (
  <div className="flex h-full items-center justify-center bg-[var(--osio-code-bg)]"><StateBlock icon={FileWarning} title={title} tone="code">{children}</StateBlock></div>
);

type BodyProps = Notice & { session: EditorSession; fileKey: string | null; epoch: number };

const FileBody: React.FC<BodyProps> = ({ session, fileKey, epoch, notice, onNotice }) => {
  const file = usePlace(fileKey, session.peers);
  const rootId = file?.root;
  const provider = React.useMemo(() => (rootId ? createDiskOps(session.client, rootId).provider : null), [session.client, rootId]);
  const [load, setLoad] = React.useState<Load>({ kind: "loading" });
  const [gone, setGone] = React.useState(false);
  // The disk bytes of an editable file, shown in hex over its editor, which stays mounted under it.
  const [hex, setHex] = React.useState<Uint8Array | null>(null);
  const place = React.useRef(file);
  React.useEffect(() => {
    place.current = file;
    if (file) session.peers.postMessage({ type: "active-file", id: `${file.root}:${file.rel}` });
  }, [file, session.peers]);

  // Keyed by the tab's key, not by where its file is: a move is the same file, and reading it
  // again here would drop whatever the person has typed and not saved yet.
  React.useEffect(() => {
    const file = place.current;
    if (!file || !provider) return undefined;
    setLoad({ kind: "loading" });
    setHex(null);
    return readRetryingInterrupted({
      // A socket knows only the roots it has listed, and this frame opens files without a tree.
      read: () => session.client.request("roots", {}).then(() => readFile(provider, file)),
      settle: (result) => {
        if ("error" in result) setLoad(failureOf(result.error));
        else setLoad("bytes" in result.value ? result.value : { kind: "ready", loaded: result.value });
      },
    });
  }, [fileKey, provider, session.client, epoch]);

  // Main says when the roots change; the editor stays mounted so text typed and not saved survives.
  React.useEffect(() => {
    setGone(false);
    if (!rootId) return undefined;
    return session.client.onRootsChanged(() => {
      session.client.request("roots", {}).then((answer) => setGone(isRootGone(answer, rootId)), () => undefined);
    });
  }, [session.client, rootId]);

  if (!fileKey || !file) return <Message title="Open this file from the Explorer"><p>This tab no longer knows its file.</p></Message>;
  if (load.kind === "loading") return null;
  if (load.kind === "missing") return <Message title="This file is gone"><p>{fileGoneCopy(session)}</p></Message>;
  if (load.kind === "tooLarge") return <Message title="This file is too large to open here"><p>The editor opens files up to 8 MiB. The terminal can still reach it.</p></Message>;
  if (load.kind === "interrupted") return <Message title={FILE_INTERRUPTED.title}><p>{FILE_INTERRUPTED.body}</p></Message>;
  if (load.kind === "failed" || !provider) return <Message title="This file could not be read" />;
  const uri = pathOf(file).uri;
  if (load.kind === "bytes") return <BytesView key={`${fileKey}:${epoch}`} bytes={load.bytes} detected={load.detected} rel={file.rel} fileKey={fileKey} uri={uri} />;
  return (
    <div className="h-full">
      {hex && <BytesView bytes={hex} detected={detectContent(hex, file.rel)} rel={file.rel} fileKey={fileKey} uri={uri} onEdit={() => setHex(null)} startInHex />}
      <div className={hex ? "hidden" : "h-full"}>
        <Editor key={`${fileKey}:${epoch}`} session={session} provider={provider} file={file} fileKey={fileKey} loaded={load.loaded} gone={gone} notice={notice} onNotice={onNotice} onHex={setHex} />
      </div>
    </div>
  );
};

// A file opened with main's reason it is not in a web tab shows that reason first (groot ADR 0113 BF44),
// and is read only once the owner picks the editor: a refused machine file costs no read until then.
export const FileView: React.FC<BodyProps & { why: string | null }> = ({ why, ...body }) => {
  const file = usePlace(body.fileKey, body.session.peers);
  const [refused, setRefused] = React.useState(why);
  const [line, setLine] = React.useState<string | null>(null);
  React.useEffect(() => {
    setRefused(why);
    setLine(null);
  }, [why, body.fileKey]);
  const download = React.useCallback(() => {
    if (!file) return;
    setLine(null);
    void downloadLine(body.session.client, { root: file.root, rel: file.rel }).then(setLine);
  }, [body.session.client, file]);
  if (refused === null || !file) return <FileBody {...body} />;
  return <RefusedNotice why={refused} name={baseOf(file.rel)} line={line} onEditor={() => setRefused(null)} onDownload={download} />;
};
