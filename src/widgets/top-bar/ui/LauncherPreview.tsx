/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LauncherPreview.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Page preview (L4): the first blocks of a page as plain text. It mounts no
// editor and never calls the store's fetchPageContent, which writes the outbox
// ledger: the store's copy is read as-is, and a page whose content is not loaded
// yet is read once over the API without touching the store (LC18).

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Block } from "@/entities/block";
import type { PageEntry } from "@/entities/page";
import { api, getActivePageJwt } from "@/shared/api/client";
import { plainTextOfInlineSource } from "@/shared/lib/text/inlineSource";
import { usePageStore } from "@/store/usePageStore";

const PREVIEW_BLOCKS = 8;

type PreviewState = { status: "loading" } | { status: "failed" } | { status: "ready"; blocks: Block[] };

/** The page's top-level blocks: the store's copy when loaded, else one read-only GET. */
function usePreviewBlocks(pageId: string): PreviewState {
  const [state, setState] = useState<PreviewState>(() => {
    const content = usePageStore.getState().pageById(pageId)?.content;
    return content?.length ? { status: "ready", blocks: content } : { status: "loading" };
  });
  const loading = state.status === "loading";
  useEffect(() => {
    if (!loading) return;
    let live = true;
    api.get<PageEntry>(`/api/pages/${pageId}`, getActivePageJwt() ?? undefined)
      .then((page) => { if (live) setState({ status: "ready", blocks: page.content ?? [] }); })
      .catch(() => { if (live) setState({ status: "failed" }); });
    return () => { live = false; };
  }, [pageId, loading]);
  return state;
}

export const LauncherPreview: React.FC<{ pageId: string; title: string }> = ({ pageId, title }) => {
  const state = usePreviewBlocks(pageId);
  const regionRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { regionRef.current?.focus(); }, []);
  const lines = state.status === "ready"
    ? state.blocks.slice(0, PREVIEW_BLOCKS)
      .map((block) => ({ id: block.id, heading: block.type.startsWith("heading"), text: plainTextOfInlineSource(block.content) }))
      .filter((line) => line.text.trim() !== "")
    : [];
  return (
    <div
      ref={regionRef}
      role="region"
      tabIndex={0}
      aria-label={`Preview of ${title}`}
      aria-busy={state.status === "loading"}
      className="max-h-[50vh] overflow-y-auto px-5 py-3 text-sm text-[var(--osio-fg-default)] focus-visible:outline-none"
    >
      {state.status === "loading" && <p className="text-[var(--osio-fg-subtle)]">Loading preview…</p>}
      {state.status === "failed" && <p className="text-[var(--osio-fg-subtle)]">This page could not be loaded.</p>}
      {state.status === "ready" && lines.length === 0 && <p className="text-[var(--osio-fg-subtle)]">This page is empty.</p>}
      {lines.map((line) => (
        <p key={line.id} className={line.heading ? "mt-2 font-semibold" : "mt-1 text-[var(--osio-fg-muted)]"}>{line.text}</p>
      ))}
    </div>
  );
};
