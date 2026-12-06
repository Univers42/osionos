/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   actions.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The action panel's model (LC17): what a row can do besides its primary action.
// The first action is always runnable and is what Enter runs, so a row that
// gains actions keeps its Enter behaviour. Pages get no Delete until B3.

import type { PaletteResult } from "../search";

/** An inline text field the panel shows instead of running at once (Rename). */
export interface ActionPrompt {
  label: string;
  initial: string;
  submit: (text: string) => void;
}

export interface RunAction {
  id: string;
  title: string;
  run: () => void;
}

export interface PromptAction {
  id: string;
  title: string;
  prompt: ActionPrompt;
}

export type LauncherAction = RunAction | PromptAction;
export type LauncherActions = readonly [RunAction, ...LauncherAction[]];

export interface ActionToast {
  kind: "success" | "error";
  title: string;
}

/** What page actions do, injected so the model stays free of stores and the clipboard. */
export interface PageActionDeps {
  /** Split and rename act on the loaded page store; a search hit it has not loaded gets no actions. */
  isLoaded: (pageId: string) => boolean;
  openInSplit: (pageId: string) => void;
  copyLink: (pageId: string) => Promise<unknown>;
  rename: (pageId: string, title: string) => void;
  /** False while the favourites feature flag is off: the action is left out. */
  canFavourite: () => boolean;
  isFavourite: (pageId: string) => boolean;
  toggleFavourite: (pageId: string) => void;
  notify: (toast: ActionToast) => void;
}

export function pageActions(row: PaletteResult, deps: PageActionDeps): LauncherActions {
  const pageId = row.id;
  const copyLink = () => {
    deps.copyLink(pageId).then(
      () => deps.notify({ kind: "success", title: "Link copied" }),
      () => deps.notify({ kind: "error", title: "Could not copy the link. Allow clipboard access and try again." }),
    );
  };
  const favourite: LauncherAction = {
    id: "favourite",
    title: deps.isFavourite(pageId) ? "Remove from favourites" : "Add to favourites",
    run: () => deps.toggleFavourite(pageId),
  };
  return [
    { id: "open", title: "Open", run: row.run },
    { id: "open-split", title: "Open in split", run: () => deps.openInSplit(pageId) },
    { id: "copy-link", title: "Copy link", run: copyLink },
    {
      id: "rename",
      title: "Rename",
      prompt: { label: "New page name", initial: row.title, submit: (text) => deps.rename(pageId, text) },
    },
    ...(deps.canFavourite() ? [favourite] : []),
  ];
}

/** Gives every loaded page row that has none its page actions; other rows are returned as they were. */
export function withPageActions<T extends PaletteResult>(rows: readonly T[], deps: PageActionDeps): T[] {
  return rows.map((row) =>
    row.kind === "page" && !row.actions && deps.isLoaded(row.id) ? { ...row, actions: pageActions(row, deps) } : row,
  );
}

/** The row's actions, or its primary action alone; a row that narrows the query has none. */
export function actionsOf(row: PaletteResult, primaryTitle: string): readonly LauncherAction[] {
  if (row.refine !== undefined) return [];
  return row.actions ?? [{ id: "primary", title: primaryTitle, run: row.run }];
}

export function filterActions(actions: readonly LauncherAction[], filter: string): LauncherAction[] {
  const needle = filter.trim().toLowerCase();
  return actions.filter((action) => action.title.toLowerCase().includes(needle));
}
