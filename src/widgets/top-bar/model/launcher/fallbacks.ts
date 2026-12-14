/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   fallbacks.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// The rows that close the root search list once text is typed (spec §L5,
// ruling LC19–LC20): the calculator answer, then Ask Binocle, Search the web,
// Search messages and Create page. Search the web follows Ask, so it never takes
// Enter from a local row (ADR 0111 BD8), and nothing reaches the web while typing. Create page is last and Ask always precedes it, so Enter
// never creates a page by default. The calculator row leads only once the
// page results are in and none matched, so "2026-12-05" + Enter still opens
// the page with that title.

import type { WebSearchOffer } from "@/shared/lib/webTab";

import { askRows, type AskActions, type PaletteScope } from "../paletteModes";
import type { PaletteResult } from "../search";
import { calculate } from "./calc";

export interface WebSearchActions {
  offer: () => WebSearchOffer;
  search: (text: string) => void;
  allow: (template: string) => void;
}

export interface FallbackActions extends AskActions {
  createPage: (title: string) => void;
  copy: (text: string) => void;
  web: WebSearchActions;
}

export interface FallbackInput {
  term: string;
  /** The ranked root rows for `term`. */
  rows: PaletteResult[];
  /** The network page results for `term` have arrived. */
  pagesSettled: boolean;
  scope: PaletteScope;
  actions: FallbackActions;
}

function calcRow(term: string, copy: (text: string) => void): PaletteResult | null {
  const result = calculate(term);
  if (!result) return null;
  return { id: "calc", title: result.text, subtitle: "Press Enter to copy the result", kind: "answer", run: () => copy(result.text) };
}

/** BD9: a synced custom engine is named and allowed once before any words go to it. */
function webRow(text: string, web: WebSearchActions): PaletteResult {
  const offer = web.offer();
  if (offer.needsAllow) {
    const title = `Search the web with ${offer.host}? Press Enter to allow`;
    return { id: "fallback:web", title, kind: "fallback", run: () => web.allow(offer.template) };
  }
  return { id: "fallback:web", title: `Search the web for “${text}”`, subtitle: offer.host, kind: "fallback", run: () => web.search(text) };
}

function fallbackRows(text: string, scope: PaletteScope, actions: FallbackActions): PaletteResult[] {
  const ask = askRows(text, actions).map((row) => ({ ...row, id: "fallback:ask", kind: "fallback" as const }));
  const messages: PaletteResult[] = scope.messages
    ? [{ id: "fallback:messages", title: `Search messages for “${text}”`, kind: "fallback", refine: `#${text}`, run: () => undefined }]
    : [];
  const create: PaletteResult = {
    id: "fallback:create",
    title: `Create page “${text}”`,
    subtitle: "A new page in this workspace",
    kind: "fallback",
    run: () => actions.createPage(text),
  };
  return [...ask, webRow(text, actions.web), ...messages, create];
}

/** `rows` with the calculator answer and the fallback rows placed around them. */
export function withFallbacks({ term, rows, pagesSettled, scope, actions }: FallbackInput): PaletteResult[] {
  const text = term.trim();
  if (!text) return rows;
  const answer = calcRow(text, actions.copy);
  const tail = fallbackRows(text, scope, actions);
  if (!answer) return [...rows, ...tail];
  if (pagesSettled && !rows.some((row) => row.kind === "page")) return [answer, ...rows, ...tail];
  // A page may still match, so the answer must not be the first row: it
  // follows the ranked rows, or the fallback rows when nothing is ranked yet
  // (after Ask alone, it would split "Use this text" into two sections).
  return rows.length > 0 ? [...rows, answer, ...tail] : [...tail, answer];
}
