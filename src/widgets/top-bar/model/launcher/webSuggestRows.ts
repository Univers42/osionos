/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   webSuggestRows.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// ADR 0114 LS20, LS24, LS26: the rows a web answer becomes. A row only ever searches the
// suggestion's words with the chosen engine (openWebSearch); nothing in the answer is a URL.

import type { PaletteResult } from "../search";

export const WEB_NOTICE_ID = "web-suggest-notice";

export interface WebAnswer {
  /** The trimmed text the answer was asked for. */
  readonly text: string;
  readonly rows: readonly string[];
}

export interface WebRowInput {
  readonly typed: string;
  readonly answer: WebAnswer;
  /** LS24: the notice row is drawn before the first request and stays for that launcher open. */
  readonly showNotice: boolean;
  readonly host: string;
  readonly search: (text: string) => void;
  readonly turnOff: () => void;
}

const fold = (text: string): string => text.trim().normalize("NFC").toLowerCase();

/** The answer's suggestions when it was asked for what is typed now; otherwise none (LS7). */
export function webCandidates(typed: string, answer: WebAnswer): readonly string[] {
  return answer.text !== "" && answer.text === typed.trim() ? answer.rows : [];
}

export function webSuggestRows(input: WebRowInput): PaletteResult[] {
  const typed = fold(input.typed);
  const rows: PaletteResult[] = webCandidates(input.typed, input.answer)
    .filter((text) => fold(text) !== typed)
    .map((text) => ({ id: `web:${text}`, title: `Search the web for “${text}”`, kind: "web", run: () => input.search(text) }));
  if (input.showNotice) {
    rows.push({ id: WEB_NOTICE_ID, title: `Words you type here go to ${input.host} for suggestions.`, subtitle: "Turn off", kind: "web", run: input.turnOff });
  }
  return rows;
}
