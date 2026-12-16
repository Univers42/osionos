import React, { useCallback, useEffect, useState } from "react";

import { Button } from "@osionos/ui/atoms/Button";

import { useUserStore } from "@/features/auth/model/useUserStore";
import { whiteboardBoardTab } from "@/widgets/workspace-grid/model/layoutPersist";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";

import { createBoardDirectory, type BoardDirectory, type ListedBoard } from "../model/boardDirectory";
import { mintBoardSlug, normalizeBoardTitle } from "../model/boardRefs";
import { galleryShown } from "../model/galleryShown";

const PICTURE = "aspect-[16/10] w-full border-b border-[var(--osio-border-default)] bg-[var(--osio-bg-subtle)] object-contain";
const CARD =
  "flex flex-col overflow-hidden rounded-lg border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] text-left transition-colors hover:border-[var(--osio-accent)]";

/** The active workspace's boards (ASAP Local keeps them as files in the workspace folder): open
 *  one, name a new one, remove one. The drawing library is not loaded until a board opens. */
export const BoardGallery: React.FC = () => {
  const workspaceId = useUserStore((s) => s.activeWorkspace()?._id ?? "");
  const [directory, setDirectory] = useState<BoardDirectory | null>(null);
  const [boards, setBoards] = useState<ListedBoard[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState("");
  const shown = useWorkspaceLayout((s) => galleryShown(s.root, s.activePaneId));

  useEffect(() => {
    let gone = false;
    setDirectory(null);
    // The client lives with the drawing library's own (its error type is the library's).
    void import("../model/inProcessBoard").then(({ boardDeps }) => {
      if (!gone) setDirectory(createBoardDirectory(boardDeps(workspaceId)));
    });
    return () => {
      gone = true;
    };
  }, [workspaceId]);

  const load = useCallback(() => {
    if (!directory) return;
    directory.list().then(
      (listed) => {
        setBoards(listed);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, [directory]);
  useEffect(() => {
    if (shown > 0) load();
  }, [load, shown]);

  const open = (slug: string, title: string): void => useWorkspaceLayout.getState().openTab(whiteboardBoardTab(slug, title, workspaceId));

  return (
    <div className="flex h-full min-h-0 flex-col overflow-auto p-6" data-testid="whiteboard-gallery">
      <form
        className="mb-5 flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          open(mintBoardSlug(), normalizeBoardTitle(name));
          setName("");
        }}
      >
        <h1 className="mr-auto text-lg font-semibold text-[var(--osio-fg-default)]">Whiteboard</h1>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          name="board-name"
          aria-label="New board name"
          placeholder="Board name"
          maxLength={200}
          className="h-8 w-56 rounded-md border border-[var(--osio-border-default)] bg-[var(--osio-bg-surface)] px-2 text-sm text-[var(--osio-fg-default)] placeholder:text-[var(--osio-fg-subtle)]"
        />
        <Button type="submit" tone="primary" disabled={workspaceId === ""}>New board</Button>
      </form>
      {failed ? <p role="alert" className="text-sm text-[var(--osio-fg-muted)]">The boards of this workspace could not be read.</p> : null}
      {boards?.length === 0 ? <p className="text-sm text-[var(--osio-fg-muted)]">No boards yet. Name one, then draw: it is kept in this workspace&apos;s folder.</p> : null}
      <ul className="grid list-none grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4 p-0">
        {(boards ?? []).map((board) => (
          <li key={board.slug} className={CARD}>
            <button type="button" className="flex flex-col text-left" onClick={() => open(board.slug, board.title)}>
              <BoardPicture board={board} directory={directory} />
              <span className="truncate px-3 pt-2 text-sm font-medium text-[var(--osio-fg-default)]">{board.title}</span>
              <span className="px-3 pb-2 text-xs text-[var(--osio-fg-muted)]">
                {board.elementCount} {board.elementCount === 1 ? "element" : "elements"} · {new Date(board.updatedAt).toLocaleDateString()}
              </span>
            </button>
            <RemoveBoard title={board.title} onRemove={() => void directory?.remove(board.slug).then(load, () => setFailed(true))} />
          </li>
        ))}
      </ul>
    </div>
  );
};

/** The board's picture, read with the whiteboard token (an `<img src>` cannot carry it). */
const BoardPicture: React.FC<{ board: ListedBoard; directory: BoardDirectory | null }> = ({ board, directory }) => {
  const [url, setUrl] = useState("");
  const stamp = board.thumbnailAt;
  useEffect(() => {
    if (!directory || stamp === null) return;
    let made = "";
    let gone = false;
    void directory.picture(board.slug).then((blob) => {
      if (gone || !blob) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [board.slug, directory, stamp]);
  return url ? <img src={url} alt="" className={PICTURE} /> : <span aria-hidden="true" className={`block ${PICTURE}`} />;
};

/** Removing asks once, in place. The board's file stays in the folder, marked removed. */
const RemoveBoard: React.FC<{ title: string; onRemove: () => void }> = ({ title, onRemove }) => {
  const [confirming, setConfirming] = useState(false);
  return (
    <span className="flex items-center gap-2 border-t border-[var(--osio-border-default)] px-2 py-1">
      {confirming ? (
        <>
          <Button tone="danger" onClick={onRemove} aria-label={`Confirm removing ${title}`}>Remove</Button>
          <Button tone="ghost" onClick={() => setConfirming(false)}>Keep it</Button>
        </>
      ) : (
        <Button tone="ghost" onClick={() => setConfirming(true)} aria-label={`Remove ${title}`}>Remove</Button>
      )}
    </span>
  );
};
