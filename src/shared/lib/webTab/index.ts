/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   index.ts                                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
export { MAX_URL, isBrowsableUrl, normalizeBrowserUrl, readAddress } from "./browserUrl";
export type { AddressReading, AddressRefusal } from "./browserUrl";
export { isPrivateAddress } from "./privateAddress";
export { isHtmlName, isPreviewAddress, isPreviewRel, isPreviewUrl, previewName, previewRelOf } from "./previewUrl";
export { DEFAULT_SEARCH_TEMPLATE, fillSearchTemplate, isSearchTemplate } from "./searchTemplate";
export { appTabsAvailable, browserBackend, chooseBrowserBackend, desktopBrowserBridge, onBrowserChord, onMenuOpen, onPreviewFile, webTabMode } from "./browserBackend";
export { SNAPSHOT_LIMIT, appSnapshots, createSnapshotStore, useAppSnapshot } from "./appSnapshots";
export type { SnapshotDeps, SnapshotStore } from "./appSnapshots";
export type { BrowserAction, BrowserBackend, BrowserChord, BrowserProblem, BrowserRetired, BrowserState, ChordEvent, DesktopBrowserBridge, OpenResult, PreviewFileEvent, PreviewOptions, ProblemKind } from "./browserBackend";
export { createWebBackend } from "./webBackend";
export { PAUSED_LABEL, isBrowserPaused, lastBrowserState, useBrowserPaused, watchBrowserState } from "./lastBrowserState";
export { SEARCH_ENGINES, isFixedSearchEngine, searchEngineHost } from "./searchEngines";
export type { SearchEngine, WebSearchOffer } from "./searchEngines";
export { allowSearchTemplate, chooseSearchEngine, chosenSearchEngine, currentWebSearch, typedSearchTemplate } from "./searchEngineChoice";
export type { WebBackendDeps } from "./webBackend";
export { forgetWebTabIntent, isSearchIntent, markWebTabIntent, webTabIntent } from "./webTabIntent";
export type { WebSearchIntent, WebTabIntent } from "./webTabIntent";
