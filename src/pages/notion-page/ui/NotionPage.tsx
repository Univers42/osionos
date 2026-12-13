/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   NotionPage.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/05/18 21:19:17 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/07 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";

import type { ActivePage } from "@/entities/page";
import { usePageStore } from "@/store/usePageStore";
import { useUserStore } from "@/features/auth";
import { pageConfigKey, resolvePageConfig, usePageConfigStore } from "@/shared/config/pageConfigStore";
import { pageHeadingFontVars } from "@/shared/config/pageHeadingFont";
import { knownPageFont } from "@/shared/config/pageFontCatalog";
import { usePageAccessContext } from "@/shared/lib/auth/pageAccess";
import { isPageReadOnly } from "@/shared/lib/auth/pageReadOnly";
import { isPerfEnabled } from "@osionos/perf-probe";
import { initRealtimeMessagesBridge } from "@/services/realtime-messages";
import { PageHeaderBar } from "@/entities/page";
import { LoadingPane } from "@/shared/ui";
import { PageBody } from "./PageBody";
import { PageBodyUnavailable } from "./PageBodyUnavailable";
import { usePageBodyLoad } from "../model/usePageBodyLoad";
import { FileReadOnlyNotice } from "@/features/page-file/ui/FileReadOnlyNotice";
import { PageConflictBanner } from "@/features/page-file/ui/PageConflictBanner";
import { usePageHeaderBarProps } from "@/entities/page/model/usePageHeaderBarProps";
import { PageHeader } from "./PageHeader";
import { WikiPages } from "./WikiPages";
import { PageOutlineRail } from "@/widgets/page-toc/PageOutlineRail";
import { anyJsDebugToolEnabled, usePageDebugStore } from "@/shared/debug/pageDebugStore";
import { MediaPageContext } from "@/shared/lib/media/useSignedMediaUrl";

import "./notionPage.css";
import "@/app/styles/debug-tools.css";

// Debug HUD (overflow scan / hover ruler / caret readout) — own chunk, mounted
// only while a JS debug tool is toggled on in ··· → Tools.
const LazyPageDebugOverlay = React.lazy(() => import("@/shared/debug/PageDebugOverlay"));

interface OsionosPageProps {
  pageId: string;
  /** Per-pane active-page ref for the header; falls back to the global one. */
  activePageRef?: ActivePage | null;
  /** "none" skips the in-page header bar: the host (the pane's tab strip, the phone top
   *  bar) holds the page actions, and the page head carries the trail. */
  chrome?: "bar" | "none";
}

/**
 * Full osionos-style page: a header bar + the page head (cover, icon, toolbar, title,
 * properties, connections — see PageHeader) + the block editor body (PageBody). The header
 * actions, comments, and property handlers live in their own files to keep this a thin shell.
 */
export const OsionosPage: React.FC<OsionosPageProps> = ({ pageId, activePageRef, chrome = "bar" }) => {
  const renderCountRef = React.useRef(0);
  // Count COMMITTED renders in a dep-less effect: writing a ref during
  // render is illegal under react-hooks/refs (and invisible to React).
  React.useEffect(() => { renderCountRef.current += 1; });

  useEffect(() => () => {
    if (isPerfEnabled()) {
      console.info(`[perf] OsionosPage renders before unmount: ${renderCountRef.current}`);
    }
  }, []);

  // Narrow shell tuple: the page object gets a new identity on every content
  // commit (typing), but this shell only branches on the
  // cover, and the first block's layout flags — subscribe to exactly those so
  // a commit inside PageBody doesn't re-render the header stack per pane.
  const shell = usePageStore(
    useShallow((s) => {
      const page = s.pageById(pageId);
      const first = page?.content?.[0];
      return {
        workspaceId: page?.workspaceId,
        isWiki: page?.surface === "wiki",
        cover: page?.cover,
        surface: page?.surface,
        soleBlock: page?.content?.length === 1,
        firstType: first?.type,
        firstLayoutMode: first?.layoutMode,
        firstLayoutRole: first?.layoutRole,
      };
    }),
  );
  // Panes pass their own activePageRef, so they must NOT subscribe to the global
  // activePage — otherwise focusing any one pane re-renders ALL open panes' editors
  // (the pane-level React.memo can't stop a store subscription inside it). Only the
  // single-view case (no ref) subscribes.
  const globalActivePage = usePageStore((s) => (activePageRef ? null : s.activePage));
  const activePage = activePageRef ?? globalActivePage;
  const activeUserId = useUserStore((s) => s.activeUserId);
  const safeUserId = activeUserId || "anonymous";
  const headerBarProps = usePageHeaderBarProps(pageId, activePage?.workspaceId);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const storedPageConfig = usePageConfigStore((s) => s.configs[pageConfigKey(safeUserId, pageId)]);
  const pageConfig = useMemo(() => resolvePageConfig(storedPageConfig), [storedPageConfig]);
  const body = usePageBodyLoad(pageId);
  const hydrateConfig = usePageConfigStore((s) => s.hydrateConfig);

  // Settings live on the server too: a page opens as it was left in another browser (#253).
  useEffect(() => {
    if (activeUserId) void hydrateConfig(activeUserId, pageId);
  }, [activeUserId, hydrateConfig, pageId]);

  // A page the bridge would refuse the PATCH opens read-only: a keystroke there is
  // dropped by the outbox and lost on the next reload. The selector returns a boolean,
  // so typing (a new page identity per commit) never re-renders this shell.
  const accessContext = usePageAccessContext();
  const readOnlyByAccess = usePageStore((s) => isPageReadOnly(s.pageById(pageId), accessContext, false));
  const readOnly = pageConfig.locked || readOnlyByAccess;

  useEffect(() => {
    initRealtimeMessagesBridge();
  }, []);

  // ··· → Tools debug toggles; each becomes a data attribute the debug-tools
  // stylesheet keys on (zero cost while off).
  const debugTools = usePageDebugStore((s) => s.enabled);

  useEffect(() => {
    const handleAddPageComment = (event: Event) => {
      const detail = (event as CustomEvent<{ pageId?: string }>).detail;
      if (detail?.pageId && detail.pageId !== pageId) return;
      setCommentsOpen(true);
    };
    globalThis.addEventListener("osionos:add-page-comment", handleAddPageComment);
    return () => globalThis.removeEventListener("osionos:add-page-comment", handleAddPageComment);
  }, [pageId]);

  const hasFullPageLayout = shell.soleBlock &&
    shell.firstType === "layout" &&
    shell.firstLayoutMode === "full_page";
  // Header canvas: cover + full-page layout = the cover becomes a full-bleed
  // backdrop behind the top of the canvas (glass cells float over it). The
  // toggle IS the cover — remove it to get a plain canvas again.
  const hasHeaderCanvas = hasFullPageLayout && !!(shell.cover ?? activePage?.cover);
  // Header BAND: a layoutRole="header" canvas as the first block — the cover
  // backdrops only that band; the rest of the page flows normally below it.
  const hasHeaderBand = shell.firstType === "layout" &&
    shell.firstLayoutRole === "header" &&
    !!(shell.cover ?? activePage?.cover);

  const pageStyle: React.CSSProperties & {
    "--page-font-family": string;
    "--page-font-size-scale": string | number;
    "--page-content-max-width": string;
    "--page-content-padding-inline": string;
  } = {
    "--page-font-family": pageConfig.cssTokens.fontFamily,
    "--page-font-size-scale": pageConfig.cssTokens.fontSizeScale,
    "--page-content-max-width": pageConfig.cssTokens.contentMaxWidth,
    "--page-content-padding-inline": pageConfig.cssTokens.contentPaddingInline,
    ...pageHeadingFontVars(pageConfig.font),
  };

  return (
    // osionos#233: a foreign upload on this page is signed with the page as its authority.
    <MediaPageContext.Provider value={pageId}>
      <div
        className={[
          "osionos-page",
          `osionos-page--font-${knownPageFont(pageConfig.font)}`,
          pageConfig.smallText ? "osionos-page--small-text" : "",
          pageConfig.fullWidth ? "osionos-page--full-width" : "",
          pageConfig.showProperties ? "" : "osionos-page--hide-properties",
          pageConfig.showConnections ? "" : "osionos-page--hide-connections",
          hasFullPageLayout ? "osionos-page--layout-canvas" : "",
          hasHeaderCanvas ? "osionos-page--header-canvas" : "",
          hasHeaderBand ? "osionos-page--header-band" : "",
          readOnly ? "osionos-page--locked" : "",
          pageConfig.presentationMode ? "osionos-page--present" : "",
        ].filter(Boolean).join(" ")}
        style={pageStyle}
        data-debug-outlines={debugTools.outlines ? "" : undefined}
        data-debug-surfaces={debugTools.surfaces ? "" : undefined}
        data-debug-grid={debugTools.grid ? "" : undefined}
        data-debug-blockinfo={debugTools.blockInfo ? "" : undefined}
        data-debug-overflow={debugTools.overflow ? "" : undefined}
      >
        {!hasFullPageLayout && pageConfig.showOutline && <PageOutlineRail pageId={pageId} />}

        {chrome === "bar" && <PageHeaderBar key={pageId} {...headerBarProps} />}

        <PageHeader
          pageId={pageId}
          activePage={activePage}
          locked={readOnly}
          showTrail={chrome === "none"}
          commentsOpen={commentsOpen}
          onToggleComments={() => setCommentsOpen((value) => !value)}
          onCloseComments={() => setCommentsOpen(false)}
        />

        {/* Surfaced sandbox divergence (ADR-001 §7). Code pages own theirs inside
            CodeFileView, so only the block editor shows this one. */}
        {body.state === "ready" && shell.surface !== "code" && <PageConflictBanner pageId={pageId} />}
        {body.state === "ready" && <FileReadOnlyNotice pageId={pageId} />}
        {body.state === "ready" && <PageBody pageId={pageId} locked={readOnly} />}
        {body.state === "loading" && <LoadingPane label="Loading page" className="py-16" />}
        {(body.state === "failed" || body.state === "signed-out") && (
          <PageBodyUnavailable signedIn={body.state === "failed"} onRetry={body.retry} />
        )}

        {shell.isWiki && shell.workspaceId ? (
          <div className="osionos-wiki-pages-wrap">
            <WikiPages pageId={pageId} workspaceId={shell.workspaceId} locked={pageConfig.locked} />
          </div>
        ) : null}

        {anyJsDebugToolEnabled(debugTools) && (
          <Suspense fallback={null}>
            <LazyPageDebugOverlay />
          </Suspense>
        )}
      </div>
    </MediaPageContext.Provider>
  );
};
