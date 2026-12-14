/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   localGuess.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS32-LS44: the launcher's AI guess talks to main's own guess route and slot, never to
// the chat route, so a guess can't queue behind or cancel a chat (LS35). Main keeps the key,
// the quotas and the models; the renderer sends only the typed text and its id.

import { api, API_BASE, ApiError, getActiveJwt } from "@/shared/api/client";

export interface GuessAnswer {
  readonly queryId: number;
  readonly guess: string;
}

export interface GuessSettings {
  readonly on: boolean;
  /** The owner's ordered list (at most 5); empty means main's defaults. */
  readonly models: readonly string[];
  /** What main actually sends: the owner's list, or the defaults. */
  readonly using: readonly string[];
  /** The provider's host, shown next to the toggle (LS33); null when no provider is set. */
  readonly host: string | null;
  readonly today: number;
  readonly perDay: number;
}

const SETTINGS = "/api/ai/local/guess/settings";
const jwt = () => getActiveJwt() ?? undefined;

export const readGuessSettings = () => api.get<GuessSettings>(SETTINGS, jwt());
export const saveGuessSettings = (input: { on: boolean; models: string[] }) => api.put<GuessSettings>(SETTINGS, input, jwt());

/** One guess; a refusal throws an ApiError whose code is main's (`guess_quota`, `provider_auth`, ...). */
export async function requestGuess(text: string, queryId: number, signal: AbortSignal): Promise<GuessAnswer> {
  const token = getActiveJwt();
  const response = await fetch(`${API_BASE}/api/ai/local/guess`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ text, queryId }),
    signal,
  });
  const body = (await response.json().catch(() => null)) as (Partial<GuessAnswer> & { error?: string }) | null;
  if (response.ok && typeof body?.queryId === "number" && typeof body.guess === "string") return { queryId: body.queryId, guess: body.guess };
  const code = body?.error ?? "provider_error";
  throw new ApiError(code, response.status, code);
}
