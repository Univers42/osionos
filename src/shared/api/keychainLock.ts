/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   keychainLock.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Recognises the desktop shell's "keychain refused" answer (503 or 423 with
 * `error: "locked"`). The state lasts until the owner quits and reopens ASAP,
 * so every consumer treats it as a distinct outcome rather than a transient error.
 */

export const KEYCHAIN_LOCKED_MESSAGE =
  "The keychain did not open ASAP's saved databases. Quit ASAP, open it again and choose Allow.";

export const AI_KEY_LOCKED_MESSAGE =
  "The keychain did not open the saved AI key. Quit ASAP, open it again and choose Allow.";

/** Returns the server's message (or the fallback sentence) when `error` is a
 *  503 or 423 with `code === "locked"` or `message === "locked"` (the http-gate
 *  client puts the body's `error` field in `message` when `code` is absent);
 *  `null` for every other error. */
export function lockedErrorMessage(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const candidate = error as { status?: unknown; code?: unknown; message?: unknown };
  if (candidate.status !== 503 && candidate.status !== 423) return null;
  const message = typeof candidate.message === "string" ? candidate.message.trim() : "";
  if (candidate.code !== "locked" && message !== "locked") return null;
  if (!message || message === "locked" || /^HTTP \d+$/.test(message)) {
    return KEYCHAIN_LOCKED_MESSAGE;
  }
  return message;
}

export function isLockedError(error: unknown): boolean {
  return lockedErrorMessage(error) !== null;
}
