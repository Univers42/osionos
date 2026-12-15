/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   webTabCommands.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's web tab commands (ADR 0111). The actions come in from sources.ts so this
// list stays data: opening a tab is the workspace grid's job, not the launcher's.

import type { PaletteCommand } from "../commands";

export interface WebTabCommandActions {
  /** An empty web tab in the focused pane, its address field focused. */
  open: () => void;
  /** An empty web tab in a new pane beside the focused one. */
  openBeside: () => void;
  /** Deletes the desktop's visited-sites record; absent where there is none (ADR 0114 LS15). */
  clearHistory?: () => void;
}

const WEB_WORDS = ["browser", "website", "address", "url", "internet"];

export function webTabCommands(actions: WebTabCommandActions): PaletteCommand[] {
  const history: PaletteCommand[] = actions.clearHistory
    ? [{ id: "web.clear-history", label: "Clear browsing history", group: "Web", keywords: ["history", "visited", "sites", "forget"], run: actions.clearHistory }]
    : [];
  return [
    { id: "web.open", label: "Open web tab", group: "Web", keywords: WEB_WORDS, run: actions.open },
    { id: "web.open-beside", label: "Open web tab beside this page", group: "Web", keywords: [...WEB_WORDS, "split"], run: actions.openBeside },
    {
      id: "web.search-engine",
      label: "Web search engine",
      group: "Web",
      keywords: ["search engine", "DuckDuckGo", "Google", "Bing", "Brave", "Startpage"],
      view: { kind: "search-engine" },
      // Only the launcher lists this command, and it pushes the view instead of calling run.
      run: () => undefined,
    },
    ...history,
  ];
}
