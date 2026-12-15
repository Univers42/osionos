/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   webTabIntent.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// What a web tab does on its first mount, kept outside the persisted layout: a tab restored
// from storage has none, so it shows "Load <host>" and waits for a click (ADR 0111 BD14). A search
// carries its words and template so the desktop fills the template itself (ADR 0111 BD7). A preview
// asks main to show its token URL (ADR 0112 LP13), a live one to reload it on save too (HL4); restored, it has
// no intent and shows as ended (LP10).
export type WebTabIntent = "load" | "address" | "preview" | "live-preview" | { readonly search: string; readonly template: string };

export type WebSearchIntent = Exclude<WebTabIntent, string>;

export const isSearchIntent = (intent: WebTabIntent | null): intent is WebSearchIntent => intent !== null && typeof intent === "object";

const intents = new Map<string, WebTabIntent>();

export const markWebTabIntent = (tabId: string, intent: WebTabIntent) => {
  intents.set(tabId, intent);
};

export const webTabIntent = (tabId: string): WebTabIntent | null => intents.get(tabId) ?? null;

export const forgetWebTabIntent = (tabId: string) => {
  intents.delete(tabId);
};
