// The machine half of the Explorer: the folders opened on this computer, one stack section each,
// using the same tree as the cloud workspace. It runs on the node's own page, so the app sees a
// frame and a file's base name when it opens a tab, never a listing or a path (F1).
import { TERMINAL_REQUEST } from "../features/machines/model/editorFrameProtocol";
import { Folder, NotebookText, SquareTerminal, X } from "lucide-react";
import React from "react";

import { EDITOR_OPEN_TAB, EDITOR_SHOW_TERMINAL } from "../features/machines/model/editorFrameProtocol";
import { ExplorerStack, FRAME_TREE_SECTION_MIN_PX, type ExplorerStackSection } from "../features/ide/ui/ExplorerStack";
import { ExplorerNotice, StateBlock } from "../features/ide/ui/ExplorerStates";
import { isMacPlatform } from "../features/ide/model/previewKeys";
import { WorkspaceExplorer, type ExplorerAreaHandle } from "../features/ide/ui/WorkspaceExplorer";
import type { ExplorerCopy, ExplorerHost } from "../features/ide/ui/explorerContext";
import { PLAIN_EXPLORER_HOST } from "../features/ide/ui/explorerContext";
import type { ExplorerMenuRequest } from "../features/ide/ui/useExplorerController";
import { Button } from "@osionos/ui/atoms/Button";
import { IconButton } from "@osionos/ui/atoms/IconButton";
import { useArmGate } from "./armGate";
import { heldReason } from "./desktopMenu";
import { DesktopRowMenu } from "./DesktopRowMenu";
import { hostItemsOf } from "./desktopHostActions";
import { confirmsDeleteInFrame, emptyFoldersCopy, offersHiddenFolders, opensFolderNatively, showsFolderBrowser } from "./desktopSession";
import { clipKeyOf, createClipActions, pasteDirOf } from "./diskClip";
import { createDragLedger, type DragLedger } from "./diskDrags";
import { askingToEdit, createDiskOps, heldUnlessArmed, tellingMoves, tellingRenames } from "./diskOps";
import { wordingRefusals } from "./diskRefusals";
import { FILES_MOVED, FILES_REMOVED, keyForFile, moveFiles } from "./fileKeys";
import { clickOpenerOf, openerOf } from "./filePreview";
import { FolderPicker } from "./FolderPicker";
import { openKnownPage, workspaceRefusal } from "./pageOfFile";
import type { EditorSession } from "./session";
import { TreeActions } from "./TreeActions";
import { useRevealRequest, type RevealRequest } from "./useRevealRequest";

// The files edition sends no `path` (LF25) and marks a folder gone from disk `missing` (LF18).
/** `workspace`: the desktop serves this folder's .omd files as pages (groot ADR 0100). `allowEdits`:
 *  its owner said yes in main's own box; until then rename and delete are held (LF60). `readOnly`: main
 *  takes no write here at all (Windows, LF49), so the menu offers none. */
type Root = { id: string; label: string; path?: string; missing?: boolean; workspace?: boolean; allowEdits?: boolean; readOnly?: boolean };
type Layout = Record<string, { collapsed?: boolean; weight?: number }>;

const LAYOUT_KEY = "osionos.machine-explorer";
const DISK_COPY: ExplorerCopy = {
  toolbar: "",
  loading: "Loading folder…",
  errorTitle: "Could not read this folder",
  emptyTitle: "This folder is empty",
  deleteQuestion: (name) => `Delete “${name}” from this computer? This cannot be undone.`,
  deleteAction: "Delete",
};

const nameOf = (label: string): string => label.split("/").filter(Boolean).at(-1) ?? label;
const quoted = (root: Root): string => `“${nameOf(root.label)}”`;
const baseOf = (rel: string): string => rel.split("/").at(-1) ?? rel;

function readLayout(): Layout {
  try {
    return JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? "{}") as Layout;
  } catch {
    return {};
  }
}

/** The file open in the editor frame, heard over the same-origin channel: the tree marks its row. */
function useActiveFile(peers: BroadcastChannel): string | null {
  const [active, setActive] = React.useState<string | null>(null);
  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => { if (event.data?.type === "active-file") setActive(event.data.id as string); };
    peers.addEventListener("message", onMessage);
    return () => peers.removeEventListener("message", onMessage);
  }, [peers]);
  return active;
}

/** The web tree's menu, unchanged by the desktop one (pinned in explorer-desktop-menu.test.ts). */
export const RowMenu: React.FC<{ request: ExplorerMenuRequest; onTerminal(): void; onClose(): void }> = ({ request, onTerminal, onClose }) => {
  const item = "flex h-7 w-full items-center rounded-[var(--osio-radius-sm)] px-2 text-left text-sm hover:bg-[var(--osio-bg-hover)]";
  const act = (run: () => void) => () => { onClose(); run(); };
  return (
    <>
      <button type="button" aria-label="Close menu" className="fixed inset-0 cursor-default" onClick={onClose} />
      <div role="menu" className="osio-surface-panel fixed z-[var(--osio-z-raised)] w-44 p-1 text-[var(--osio-fg-default)]" style={{ top: Math.min(request.y, innerHeight - 110), left: Math.min(request.x, innerWidth - 180) }}>
        {request.kind === "dir" && <button type="button" role="menuitem" className={item} onClick={act(onTerminal)}>Open in Terminal</button>}
        <button type="button" role="menuitem" className={item} onClick={act(request.rename)}>Rename</button>
        <button type="button" role="menuitem" className={`${item} text-[var(--osio-danger)]`} onClick={act(request.remove)}>Delete</button>
      </div>
    </>
  );
};

// A closed dock has no terminal page listening yet, so the request also waits in storage for it.
function askTerminal(session: EditorSession, path: string): void {
  try { localStorage.setItem(TERMINAL_REQUEST, JSON.stringify({ path, at: Date.now() })); } catch { /* an open dock still hears it */ }
  session.peers.postMessage({ type: "open-terminal", path });
}

const MissingRoot: React.FC<{ onRemove(): void }> = ({ onRemove }) => (
  <StateBlock icon={Folder} title="Folder not found" actions={<Button size="sm" onClick={onRemove}>Remove</Button>}>
    <p>It was moved, renamed or deleted on this computer.</p>
  </StateBlock>
);

const IS_MAC = typeof navigator !== "undefined" && isMacPlatform(navigator.userAgent);

type RootTreeProps = {
  session: EditorSession; root: Root; ledger: DragLedger; useIsActive: ExplorerHost["useIsActive"];
  armed: boolean; handle(tree: ExplorerAreaHandle | null): void; tell(line: string): void;
};

const RootTree: React.FC<RootTreeProps> = ({ session, root, ledger, useIsActive, armed, handle, tell }) => {
  // What main answered here counts until the next roots answer changes main's record (MW38, MW39).
  const [heard, setHeard] = React.useState<boolean | null>(null);
  React.useEffect(() => setHeard(null), [root.allowEdits]);
  const askEdits = React.useCallback(() => session.client.request("allowEdits", { root: root.id }).then(
    (answer) => { const yes = answer.allowEdits === true; if (yes) setHeard(true); return yes; },
    () => false,
  ), [session.client, root.id]);
  const makeReadOnly = React.useCallback(() => void session.client.request("makeReadOnly", { root: root.id }).then(
    (answer) => { if (answer.allowEdits === false) setHeard(false); },
    // A refused switch leaves the folder editable and the menu still offering it: nothing to undo.
    () => undefined,
  ), [session.client, root.id]);
  const ops = React.useMemo(() => {
    const { ops: plain } = createDiskOps(session.client, root.id);
    // Open tabs follow a moved file: their keys are rewritten, then every file frame is told (LF68).
    const onMoved = (from: string, to: string) => { moveFiles(root.id, from, to); session.peers.postMessage({ type: FILES_MOVED }); };
    if (!session.desktop) return tellingMoves(plain, onMoved);
    const move = async (rel: string, toDir: string) => { await session.client.request("move", { root: root.id, rel, toDir }); };
    // A rename main answered moves the tabs too, and a delete makes them look again (MW19).
    const onRemoved = () => session.peers.postMessage({ type: FILES_REMOVED });
    const told = tellingRenames(tellingMoves(plain, onMoved, move), { onMoved, onRemoved });
    // A folder its owner made read-only asks main's own box before a write leaves (MW39),
    // and rename and delete leave only while LF31's gate is armed, read at send time (LF60).
    return heldUnlessArmed(wordingRefusals(askingToEdit(told, askEdits)), ledger.isArmed);
  }, [session.client, session.desktop, session.peers, root.id, askEdits, ledger]);
  const edits = heard ?? root.allowEdits === true;
  const held = session.desktop ? heldReason({ armed, edits }) : null;
  const [menu, setMenu] = React.useState<ExplorerMenuRequest | null>(null);
  const clip = React.useMemo(() => createClipActions(session.client, root.id, { isArmed: ledger.isArmed, edits: () => edits }), [session.client, root.id, ledger, edits]);
  const [clipNotice, setClipNotice] = React.useState<string | null>(null);
  const host = React.useMemo<ExplorerHost>(() => ({ ...PLAIN_EXPLORER_HOST, useIsActive, drags: ledger.forRoot(root.id, { edits: () => edits, told: setClipNotice }) }), [useIsActive, ledger, root.id, edits]);
  const onClipKey = (event: React.KeyboardEvent) => {
    const action = session.desktop ? clipKeyOf(event, IS_MAC) : null;
    if (!action || event.target instanceof HTMLInputElement) return;
    const row = event.target instanceof Element ? event.target.closest("[data-rel]") : null;
    const rel = row?.getAttribute("data-rel") ?? "";
    if (action !== "paste" && rel === "") return;
    event.preventDefault();
    const to = action === "paste" ? pasteDirOf(row?.hasAttribute("aria-expanded") ? "dir" : "page", rel) : rel;
    clip[action](to).then(() => setClipNotice(null), (error: unknown) => setClipNotice(error instanceof Error ? error.message : String(error)));
  };
  const runHost = React.useMemo(() => hostItemsOf(session, root.id, tell), [session, root.id, tell]);
  const previews = React.useMemo(() => openerOf(session, root.id, setClipNotice), [session, root.id]);
  const clickOpens = React.useMemo(() => clickOpenerOf(session, root.id, setClipNotice), [session, root.id]);
  const menuRoot = { kind: session.machine === undefined ? "local" : "machine", readOnly: root.readOnly === true } as const;

  const openFile = React.useCallback((rel: string) => {
    const asText = () => session.link.tell({ type: EDITOR_OPEN_TAB, key: keyForFile({ root: root.id, rel }), title: baseOf(rel) });
    const opens = session.desktop ? () => void clickOpens(rel) : asText;
    if (!root.workspace || !rel.toLowerCase().endsWith(".omd")) return opens();
    void openKnownPage(session, { root: root.id, rel }).then((opened) => { if (!opened) asText(); });
  }, [session, root.id, root.workspace, clickOpens]);

  // To the side always opens the file's text, even a workspace's page: the page tab has no side.
  const openToSide = React.useCallback((rel: string) => {
    session.link.tell({ type: EDITOR_OPEN_TAB, key: keyForFile({ root: root.id, rel }), title: baseOf(rel), side: true });
  }, [session, root.id]);

  const openTerminal = React.useCallback((rel: string) => {
    if (root.path === undefined) return;
    askTerminal(session, rel ? `${root.path}/${rel}` : root.path);
    session.link.tell({ type: EDITOR_SHOW_TERMINAL });
  }, [session, root.path]);

  const pageIdOf = React.useCallback((rel: string, kind: string) => (kind === "dir" ? undefined : `${root.id}:${rel}`), [root.id]);

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto overflow-x-hidden px-2" onKeyDown={onClipKey}>
      {clipNotice && <ExplorerNotice message={clipNotice} onDismiss={() => setClipNotice(null)} />}
      <WorkspaceExplorer ops={ops} plainFiles copy={DISK_COPY} host={host} onOpen={openFile} pageIdOf={pageIdOf} onRowMenu={setMenu} confirmsDelete={confirmsDeleteInFrame(session)} toolbar={false} handle={handle} {...(session.desktop ? { onAreaMenu: setMenu, writesHeld: held, backspaceDeletes: true } : {})} />
      {menu && !session.desktop && <RowMenu request={menu} onTerminal={() => openTerminal(menu.rel)} onClose={() => setMenu(null)} />}
      {menu && session.desktop && <DesktopRowMenu request={menu} held={held} edits={edits} root={menuRoot} clip={clip} onClipFailed={setClipNotice} onHost={(id) => void runHost(id, menu.rel)} onAllowEdits={() => void askEdits()} onMakeReadOnly={makeReadOnly} onOpenToSide={() => openToSide(menu.rel)} onPreview={(placement) => void previews(menu.rel, placement)} onClose={() => setMenu(null)} />}
    </div>
  );
};

type ViewProps = { session: EditorSession; pickRequests: number; epoch: number; reveal: RevealRequest | null };

/** The folders, inside the element the tree's arm gate watches: LF31's own gate, not a copy, so a
 *  dragged row moves only when armed at its start, with no arming since, and still visible (MW86). */
export const ExplorerView: React.FC<ViewProps> = (props) => {
  const viewRef = React.useRef<HTMLDivElement>(null);
  const [ledger] = React.useState(() => createDragLedger(undefined, props.session.desktop ? props.session.client : undefined));
  const armed = useArmGate(props.session.desktop === true, viewRef, ledger);
  React.useEffect(() => ledger.setArmed(armed), [ledger, armed]);
  return <div ref={viewRef} data-files-explorer="" className="h-full min-h-0"><Folders {...props} ledger={ledger} armed={armed} /></div>;
};

const Folders: React.FC<ViewProps & { ledger: DragLedger; armed: boolean }> = ({ session, pickRequests, epoch, reveal, ledger, armed }) => {
  const [roots, setRoots] = React.useState<Root[] | null>(null);
  const [picking, setPicking] = React.useState(false);
  const [layout, setLayout] = React.useState<Layout>(readLayout);
  const [notice, setNotice] = React.useState<string | null>(null);
  const active = useActiveFile(session.peers);
  const trees = React.useRef(new Map<string, ExplorerAreaHandle>());

  const loadRoots = React.useCallback(() => {
    session.client.request("roots", {}).then((answer) => setRoots(answer.roots as Root[]), () => setRoots((known) => known ?? []));
  }, [session.client]);

  React.useEffect(loadRoots, [loadRoots, epoch]);
  React.useEffect(() => { if (pickRequests > 0) setPicking(true); }, [pickRequests]);
  // `osionos <path>` adds a root from the machine's own terminal; every open frame shows it.
  React.useEffect(() => session.client.onRootsChanged(loadRoots), [session.client, loadRoots]);
  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => { if (event.data?.type === "roots-changed") loadRoots(); };
    session.peers.addEventListener("message", onMessage);
    return () => session.peers.removeEventListener("message", onMessage);
  }, [session.peers, loadRoots]);

  const useIsActive = React.useCallback((id: string) => id !== "" && id === active, [active]);

  const update = (next: Layout) => {
    setLayout(next);
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(next)); } catch { /* the layout just resets */ }
  };

  // A collapsed section has no tree to ask, so it opens first and the request follows its first paint.
  // Caveat: one frame is assumed enough for the tree to mount; a slower first render drops the request
  // silently (a header menu then needs a second right-click), and a reveal before the roots are listed
  // finds no section at all.
  const withSection = (id: string, act: (tree: ExplorerAreaHandle) => void) => {
    if (layout[id]?.collapsed === true) update({ ...layout, [id]: { ...layout[id], collapsed: false } });
    requestAnimationFrame(() => { const tree = trees.current.get(id); if (tree) act(tree); });
  };
  useRevealRequest(reveal, (root, rel) => withSection(root, (tree) => tree.reveal(rel)));

  // This computer's frame in the files edition asks main for its native picker and never browses the
  // disk itself; a machine's frame browses that machine in FolderPicker, which main's box cannot show (MS26).
  const native = opensFolderNatively(session);
  React.useEffect(() => {
    if (!picking || !native) return;
    void session.client.request("chooseRoot", {}).then((answer) => { if (answer.root) loadRoots(); }, () => undefined).finally(() => setPicking(false));
  }, [picking, native, session, loadRoots]);

  if (showsFolderBrowser(picking, session)) return <FolderPicker client={session.client} hiddenFolders={offersHiddenFolders(session)} onCancel={() => setPicking(false)} onOpened={() => { setPicking(false); loadRoots(); session.peers.postMessage({ type: "roots-changed" }); }} />;
  if (roots === null) return null;
  if (roots.length === 0) {
    const copy = emptyFoldersCopy(session);
    return (
      <StateBlock icon={Folder} title={copy.title} actions={<Button size="sm" tone="primary" onClick={() => setPicking(true)}>{copy.action}</Button>}>
        <p>{copy.body}</p>
      </StateBlock>
    );
  }

  const close = (root: Root) => {
    void session.client.request("removeRoot", { root: root.id }).then(loadRoots);
  };

  // Main asks in its own box and decides; this page learns only whether the folder is a workspace now.
  const openAsWorkspace = (root: Root) => {
    setNotice(null);
    session.client.request("asWorkspace", { root: root.id }).then(
      (answer) => { if (typeof answer.refused === "string") setNotice(workspaceRefusal(answer.refused, quoted(root))); loadRoots(); },
      () => setNotice(workspaceRefusal("unavailable", quoted(root))),
    );
  };

  const openHeaderMenu = (id: string, at: { x: number; y: number }, returnTo: HTMLElement) => {
    withSection(id, (tree) => tree.openAreaMenu(at, returnTo));
  };

  const sections: ExplorerStackSection[] = roots.map((root) => ({
    id: root.id,
    title: nameOf(root.label),
    detail: root.label === nameOf(root.label) ? undefined : root.label,
    icon: <Folder size={14} />,
    collapsed: layout[root.id]?.collapsed === true,
    onMenu: session.desktop && !root.missing ? (at, returnTo) => openHeaderMenu(root.id, at, returnTo) : undefined,
    weight: layout[root.id]?.weight ?? 1, minHeight: FRAME_TREE_SECTION_MIN_PX,
    actions: (
      <>
        {!root.missing && <TreeActions act={(run) => withSection(root.id, run)} />}
        {root.path !== undefined && <IconButton size="xs" label="Open in terminal" onClick={() => { askTerminal(session, root.path as string); session.link.tell({ type: EDITOR_SHOW_TERMINAL }); }}><SquareTerminal size={14} /></IconButton>}
        {session.desktop && session.machine === undefined && !root.missing && <IconButton size="xs" label="Open in Integrated Terminal" onClick={() => void hostItemsOf(session, root.id, setNotice)("openTerminal", "")}><SquareTerminal size={14} /></IconButton>}
        {session.desktop && !root.missing && !root.workspace && <IconButton size="xs" label="Open as workspace" onClick={() => openAsWorkspace(root)}><NotebookText size={14} /></IconButton>}
        <IconButton size="xs" label="Close folder" onClick={() => close(root)}><X size={14} /></IconButton>
      </>
    ),
    children: root.missing ? <MissingRoot onRemove={() => close(root)} /> : <RootTree key={`${root.id}:${epoch}`} session={session} root={root} ledger={ledger} useIsActive={useIsActive} armed={armed} tell={setNotice} handle={(tree) => { if (tree) trees.current.set(root.id, tree); else trees.current.delete(root.id); }} />,
  }));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ExplorerStack
        sections={sections}
        onToggle={(id) => update({ ...layout, [id]: { ...layout[id], collapsed: !(layout[id]?.collapsed === true) } })}
        onResize={(upperId, upperWeight, lowerId, lowerWeight) => update({ ...layout, [upperId]: { ...layout[upperId], weight: upperWeight }, [lowerId]: { ...layout[lowerId], weight: lowerWeight } })}
      />
      {notice !== null && (
        <div role="status" className="flex shrink-0 items-start gap-2 border-t border-[var(--osio-border-default)] px-2 py-1.5 text-xs text-[var(--osio-fg-default)]">
          <span className="min-w-0 flex-1">{notice}</span>
          <IconButton size="xs" label="Dismiss" onClick={() => setNotice(null)}><X size={12} /></IconButton>
        </div>
      )}
    </div>
  );
};
