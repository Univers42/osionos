/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   perfFixtures.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Browser-side fixtures + metric readers for the Playwright perf layer (tests/e2e/perf).
// Only reachable where loadTest.ts is (the dev server) and only installed when
// isPerfEnabled(). They write through the real page store in ONE setState, so a
// 2 000-page or 500-child fixture costs a single derive, not 2 000 store actions.

import { createElement, useState } from "react";
import { createRoot } from "react-dom/client";

import type { Block } from "@/entities/block";
import type { PageEntry } from "@/entities/page";
import { codeBlockOf, createCodeFileBlock } from "@/features/ide/model/codeFile";
import { usePageStore } from "@/store/usePageStore";
import { derivePageState } from "@/store/pageStore.helpers";
import { getPerfDurations, isPerfEnabled, resetPerfMetrics } from "@osionos/perf-probe";
import { Button, Toggle } from "@/shared/ui";
import { GlassBodyProvider } from "@osionos/ui/glass/GlassBodyProvider";
import { GlassPopupProvider } from "@osionos/ui/glass/GlassPopupProvider";
import { Dropdown } from "@osionos/ui/primitives/Dropdown";
import { Popover, type PopoverProps } from "@osionos/ui/primitives/Popover";
import { TopBarMenu } from "@/widgets/top-bar/ui/TopBarMenu";
import { createPerfPage, resolvePerfWorkspace } from "./loadTest";

// Not "perf-page-": loadTest's __perfSeed prunes that prefix on every call.
const FIXTURE_PREFIX = "perf-fx-";

export interface PerfFixtureFolder {
  folderId: string;
  folderTitle: string;
  childCount: number;
}

declare global {
  var __perfSeedPages: ((count: number) => number) | undefined;
  var __perfSeedFolder: ((childCount: number) => PerfFixtureFolder) | undefined;
  var __perfOpenCodePage: ((fileName?: string, text?: string) => string) | undefined;
  var __perfCodeText: ((pageId: string) => string | undefined) | undefined;
  var __perfOpenBlockPage: ((blockCount: number, text?: string, extra?: Block[]) => string) | undefined;
  var __perfBlockCount: ((pageId: string) => number) | undefined;
  var __perfDurations: ((name: string) => number[]) | undefined;
  var __perfReset: (() => void) | undefined;
  var __perfMountToggles: ((count: number) => () => void) | undefined;
  var __perfMountButtons: ((onScreen: number, near: number) => () => void) | undefined;
  var __perfMountPanels: (() => () => void) | undefined;
}

function makeFixturePage(id: string, overrides: Partial<PageEntry>): PageEntry {
  const { workspaceId, ownerId } = resolvePerfWorkspace();
  return { ...createPerfPage(id, workspaceId, ownerId), title: id, ...overrides };
}

function addPages(entries: PageEntry[]): void {
  const { workspaceId } = resolvePerfWorkspace();
  usePageStore.setState((state) => derivePageState({
    ...state.pages,
    [workspaceId]: [...(state.pages[workspaceId] ?? []), ...entries],
  }, state));
}

export function perfSeedPages(count: number): number {
  const entries = Array.from({ length: count }, (_, index) => makeFixturePage(
    `${FIXTURE_PREFIX}bulk-${index}`,
    { title: `Bulk page ${index}`, content: [{ id: `${FIXTURE_PREFIX}b-${index}`, type: "paragraph", content: `Body ${index}` }] },
  ));
  addPages(entries);
  return entries.length;
}

export function perfSeedFolder(childCount: number): PerfFixtureFolder {
  const folderId = `${FIXTURE_PREFIX}folder`;
  const folderTitle = "perf-folder";
  const folder = makeFixturePage(folderId, { title: folderTitle, content: [] });
  const children = Array.from({ length: childCount }, (_, index) => makeFixturePage(
    `${FIXTURE_PREFIX}file-${index}`,
    { title: `file-${String(index).padStart(4, "0")}.ts`, parentPageId: folderId, content: [] },
  ));
  addPages([folder, ...children]);
  return { folderId, folderTitle, childCount };
}

export function perfOpenCodePage(fileName = "perf.ts", text = "const a = 1;\n"): string {
  const id = `${FIXTURE_PREFIX}code-${Date.now()}`;
  const page = makeFixturePage(id, { title: fileName, surface: "code", content: [createCodeFileBlock(fileName, text)] });
  addPages([page]);
  usePageStore.getState().openPage({ id, workspaceId: page.workspaceId, kind: "page", title: page.title });
  return id;
}

/** `extra` blocks follow the paragraphs as given (a large dropped file, treeDropLargeBlock.perf.spec.mjs). */
export function perfOpenBlockPage(blockCount: number, text = "with some text", extra: Block[] = []): string {
  const id = `${FIXTURE_PREFIX}blocks-${Date.now()}`;
  const content: Block[] = Array.from({ length: blockCount }, (_, index) => ({
    id: `${id}-b${index}`, type: "paragraph" as const, content: `Block ${index} ${text}`,
  }));
  content.push(...extra);
  const page = makeFixturePage(id, { title: `Blocks ${blockCount}`, content });
  addPages([page]);
  usePageStore.getState().openPage({ id, workspaceId: page.workspaceId, kind: "page", title: page.title });
  return id;
}

function PerfToggle({ index }: { index: number }) {
  const [checked, setChecked] = useState(index % 2 === 0);
  return createElement(Toggle, { checked, onChange: setChecked, label: `Perf switch ${index + 1}` });
}

/**
 * Mounts `count` switches in a grid over the page, all on screen at 1440x900 (glassSwitch.perf.spec.mjs);
 * returns the unmount.
 */
export function perfMountToggles(count: number): () => void {
  const host = document.createElement("div");
  host.dataset.perfToggles = "";
  host.style.cssText = "position:fixed;inset:80px 80px auto auto;z-index:50;display:grid;grid-template-columns:repeat(8,48px);gap:16px;padding:16px;background:var(--osio-bg-surface)";
  document.body.append(host);
  const root = createRoot(host);
  root.render(Array.from({ length: count }, (_, index) => createElement(PerfToggle, { key: index, index })));
  return () => {
    root.unmount();
    host.remove();
  };
}

const BUTTON_TONES = ["default", "primary", "danger"] as const;

/**
 * Mounts a row of `onScreen` Buttons along the bottom of the viewport and `near` more in rows just
 * below it, out of sight but close enough for the glass body to mount its layer
 * (glassButton.perf.spec.mjs); returns the unmount.
 */
export function perfMountButtons(onScreen: number, near: number): () => void {
  const host = document.createElement("div");
  host.dataset.perfButtons = "";
  host.style.cssText = `position:fixed;left:120px;top:calc(100vh - 56px);z-index:50;display:grid;grid-template-columns:repeat(${onScreen},132px);gap:40px 12px;padding:12px;background:var(--osio-bg-surface)`;
  document.body.append(host);
  const root = createRoot(host);
  const buttons = Array.from({ length: onScreen + near }, (_, index) => createElement(Button, { key: index, tone: BUTTON_TONES[index % BUTTON_TONES.length] }, `Perf button ${index + 1}`));
  root.render(createElement(GlassBodyProvider, null, buttons));
  return () => {
    root.unmount();
    host.remove();
  };
}

const PERF_SPEEDS = [
  { value: "standard", label: "Standard" },
  { value: "express", label: "Express" },
  { value: "same-day", label: "Same day" },
];

function PerfPanels() {
  const [speed, setSpeed] = useState("standard");
  const [popOpen, setPopOpen] = useState(false);
  const popAnchorRef = { current: null as HTMLButtonElement | null };
  const popAnchor = createElement("button", {
    ref: (node: HTMLButtonElement | null) => { popAnchorRef.current = node; },
    type: "button",
    "data-panel-trigger": "popover",
    "aria-haspopup": "menu",
    "aria-expanded": popOpen,
    onClick: () => setPopOpen((was) => !was),
    className: "h-10 w-44 rounded-full bg-[var(--osio-bg-surface)] px-4 text-sm font-medium text-[var(--osio-fg-default)]",
  }, "Panel popover");
  const popProps: PopoverProps = {
    anchorRef: popAnchorRef,
    open: popOpen,
    onClose: () => setPopOpen(false),
    glass: true,
    className: "w-56 rounded-3xl",
    children: createElement("button", {
      type: "button",
      "data-glass-pick": "",
      "data-pop-action": "",
      onClick: () => setPopOpen(false),
      className: "w-full rounded-xl px-3 py-2 text-left text-sm text-[var(--osio-fg-default)]",
    }, "Run popover action"),
  };
  return createElement("div", { className: "flex items-start gap-16" },
    createElement("div", { "data-panel-trigger": "menu" },
      createElement(TopBarMenu, {
        groups: [{ id: "perf-menu", label: "Panel menu", items: [{ id: "menu-run", label: "Run menu action", run: () => undefined }] }],
      }),
    ),
    createElement("div", null,
      createElement(Dropdown, { label: "Panel dropdown", value: speed, options: PERF_SPEEDS, onChange: setSpeed }),
    ),
    createElement("div", { className: "relative" },
      popAnchor,
      createElement(Popover, popProps),
    ),
  );
}

/**
 * Mounts a menu, a dropdown and a popover asking for the popup glass (glassPanels.perf.spec.mjs);
 * returns the unmount.
 */
export function perfMountPanels(): () => void {
  const host = document.createElement("div");
  host.dataset.panelsBoard = "";
  host.style.cssText = "position:fixed;left:40px;top:120px;z-index:60;padding:24px";
  document.body.append(host);
  const root = createRoot(host);
  root.render(createElement(GlassPopupProvider, null, createElement(PerfPanels)));
  return () => {
    root.unmount();
    host.remove();
  };
}

if (isPerfEnabled()) {
  globalThis.__perfSeedPages = perfSeedPages;
  globalThis.__perfSeedFolder = perfSeedFolder;
  globalThis.__perfOpenCodePage = perfOpenCodePage;
  globalThis.__perfCodeText = (pageId) => codeBlockOf(usePageStore.getState().pageById(pageId))?.content;
  globalThis.__perfOpenBlockPage = perfOpenBlockPage;
  globalThis.__perfBlockCount = (pageId) => usePageStore.getState().pageById(pageId)?.content?.length ?? -1;
  globalThis.__perfDurations = getPerfDurations;
  globalThis.__perfReset = resetPerfMetrics;
  globalThis.__perfMountToggles = perfMountToggles;
  globalThis.__perfMountButtons = perfMountButtons;
  globalThis.__perfMountPanels = perfMountPanels;
}
