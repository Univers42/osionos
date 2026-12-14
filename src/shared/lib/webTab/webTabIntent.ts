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
// from storage has none, so it shows "Load <host>" and waits for a click (ADR 0109 BD14).
export type WebTabIntent = "load" | "address";

const intents = new Map<string, WebTabIntent>();

export const markWebTabIntent = (tabId: string, intent: WebTabIntent) => {
  intents.set(tabId, intent);
};

export const webTabIntent = (tabId: string): WebTabIntent | null => intents.get(tabId) ?? null;

export const forgetWebTabIntent = (tabId: string) => {
  intents.delete(tabId);
};
