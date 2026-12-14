/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   views.ts                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { PaletteCommand } from "../commands";

// The launcher's view stack (L4, LC18): a view replaces the list in the bar
// instead of opening a dialog of its own. Each frame keeps the query of the
// view it covered, so a pop gives the search text back as it was.

export type LauncherView =
  /** A narrowed list (a refine row such as ":Theme "): the input and results stay. */
  | { kind: "list"; title: string }
  | { kind: "rename"; pageId: string; title: string }
  | { kind: "create-page" }
  | { kind: "quick-capture" }
  | { kind: "search-engine" }
  /** Read-only first blocks of a page: mounts no editor, writes nothing. */
  | { kind: "preview"; pageId: string; title: string }
  /** One streamed answer (H5): POSTs once on mount, which only an explicit Tab/Enter reaches (HC34). */
  | { kind: "quick-ai"; prompt: string; agentId: string | null; botName: string; pageIds: readonly string[]; conversationId?: string };

export interface ViewFrame {
  view: LauncherView;
  /** The query of the view below, restored when this one pops. */
  parentQuery: string;
}

export function viewTitle(view: LauncherView): string {
  switch (view.kind) {
    case "list": return view.title;
    case "rename": return `Rename ${view.title}`;
    case "create-page": return "Create page";
    case "quick-capture": return "Quick capture";
    case "search-engine": return "Web search engine";
    case "preview": return `Preview of ${view.title}`;
    case "quick-ai": return `Ask ${view.botName}`;
  }
}

/** A form view hides the search input; a list view keeps it. */
export const isFormView = (view: LauncherView): boolean => view.kind !== "list";

export function pushFrame(stack: readonly ViewFrame[], view: LauncherView, parentQuery: string) {
  return { stack: [...stack, { view, parentQuery }], announcement: viewTitle(view) };
}

export function popFrame(stack: readonly ViewFrame[]) {
  const top = stack.at(-1);
  if (!top) return null;
  const rest = stack.slice(0, -1);
  const below = rest.at(-1);
  return { stack: rest, query: top.parentQuery, announcement: `Back to ${below ? viewTitle(below.view) : "Search"}` };
}

/** LC18: Backspace pops a view only when there is nothing left to delete before the caret. */
export function shouldPopOnBackspace(input: { value: string; selectionStart: number | null; selectionEnd: number | null }): boolean {
  return input.value === "" && input.selectionStart === 0 && input.selectionEnd === 0;
}

const CREATE_PAGE: PaletteCommand = {
  id: "launcher.create-page",
  label: "Create page…",
  group: "File",
  keywords: ["new page", "location"],
  view: { kind: "create-page" },
  // Only the launcher lists this command, and it pushes the view instead of calling run.
  run: () => undefined,
};

/** The commands the launcher opens as views: Quick capture (shipped only behind its flag) and Create page…. */
export function withViewCommands(commands: readonly PaletteCommand[]): PaletteCommand[] {
  const viewed = commands.map((command) => (
    command.id === "file.capture" && !command.view ? { ...command, view: { kind: "quick-capture" } as const } : command
  ));
  return viewed.some((command) => command.id === CREATE_PAGE.id) ? viewed : [...viewed, CREATE_PAGE];
}
