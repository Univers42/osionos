/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   localProviderModel.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { LocalProvider } from "@/features/ai/api/localProvider";
import { ApiError } from "@/shared/api/client";
import { AI_KEY_LOCKED_MESSAGE, isLockedError } from "@/shared/api/keychainLock";

export interface LocalProviderPanelState {
  locked: boolean;
  lockedMessage: string | null;
  saveDisabled: boolean;
  removeDisabled: boolean;
}

/** Derives lock state and action availability for the AI provider settings panel. */
export function localProviderPanelState(provider: LocalProvider | null, busy: boolean): LocalProviderPanelState {
  const locked = provider?.locked === true;
  return {
    locked,
    lockedMessage: locked ? AI_KEY_LOCKED_MESSAGE : null,
    saveDisabled: busy || locked,
    removeDisabled: busy || locked,
  };
}

/** Maps a local provider API failure (including 423 locked) to a user-facing message. */
export function localProviderError(error: unknown): string {
  if (isLockedError(error)) return AI_KEY_LOCKED_MESSAGE;
  if (error instanceof ApiError) {
    switch (error.code) {
      case "key_required":
        return "Enter the provider's API key.";
      case "declined":
        return "You declined the provider in the confirmation dialog.";
      case "confirm_pending":
        return "A confirmation dialog is already open.";
      case "invalid_provider":
        return "That URL or model is not accepted: use https, or http only for localhost.";
    }
  }
  return error instanceof Error ? error.message : "The AI provider request failed.";
}
