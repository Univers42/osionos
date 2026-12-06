/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LibraryMediaViewer.tsx                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


/**
 * A Media row opened from the sidebar Library, loaded as its own chunk. Image, video
 * and audio play in the browser's native elements; a PDF opens in a new tab and any
 * other file downloads. Remove hides the row and deletes after an undo window (mediaRemoval.ts). Nothing is framed (HC7): the bridge serves PDFs as attachments
 * under a sandboxing CSP, which browsers refuse to render inside a frame.
 */

import React from "react";
import { Modal } from "@osionos/ui/primitives";
import { getCurrentPageAccessContext } from "@/shared/lib/auth/pageAccess";
import { mediaOpening } from "@/shared/lib/media/mediaKinds";
import { mediaLinkProps } from "@/shared/lib/media/libraryEntries";
import type { MediaItem } from "@/shared/lib/media/mediaList";
import { removeMediaWithUndo } from "@/shared/lib/media/mediaRemoval";
import { hideLibraryMedia, libraryMediaItem, refreshLibraryMedia } from "../model/libraryRemoteSources";

const MUTED = "text-sm text-[var(--osio-fg-muted)]";
const LINK = "text-sm font-medium text-[var(--osio-accent-text)] underline underline-offset-2";
const FRAME = "max-h-[70vh] w-full rounded-sm bg-[var(--osio-bg-subtle)] object-contain";

const Preview: React.FC<{ item: MediaItem }> = ({ item }) => {
  switch (mediaOpening(item.mimeType)) {
    case "image": return <img src={item.href} alt={item.name} className={FRAME} />;
    case "video": return <video src={item.href} controls preload="metadata" className={FRAME} aria-label={item.name} />;
    case "audio": return <audio src={item.href} controls preload="metadata" className="w-full" aria-label={item.name} />;
    case "new-tab": return <p className={MUTED}>PDFs open in a new tab.</p>;
    default: return <p className={MUTED}>This file type has no preview. Download it to open it.</p>;
  }
};

export const LibraryMediaViewer: React.FC<{ url: string; onClose: () => void }> = ({ url, onClose }) => {
  const userId = getCurrentPageAccessContext()?.userId ?? "";
  const item = userId ? libraryMediaItem(userId, url) : null;
  const title = item?.name ?? "Media";
  const remove = (target: MediaItem): void => {
    removeMediaWithUndo(target, { hide: () => { hideLibraryMedia(userId, target.url); onClose(); }, restore: () => refreshLibraryMedia(userId) });
  };
  const action = item && mediaOpening(item.mimeType) === "download" ? "Download" : "Open in a new tab";
  return (
    <Modal open onClose={onClose} title={title} size="md">
      <div data-testid="library-media-viewer" className="space-y-3 p-4">
        <p aria-hidden className="osio-h4 truncate">{title}</p>
        {item ? (
          <>
            <Preview item={item} />
            <div className="flex items-center justify-between gap-3">
              <a {...mediaLinkProps(item)} className={LINK}>{action}</a>
              <button type="button" className={LINK} onClick={() => remove(item)}>Remove</button>
            </div>
          </>
        ) : (
          <p className={MUTED} role="alert">This file is no longer in your library.</p>
        )}
      </div>
    </Modal>
  );
};

export default LibraryMediaViewer;
