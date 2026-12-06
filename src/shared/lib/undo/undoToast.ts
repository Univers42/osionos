/**
 * The one Undo affordance: a change applies at once, and an info toast offers to take it back
 * for UNDO_WINDOW_MS. Media removal and the settings resets share it.
 */

import { useToastStore } from '@osionos/ui/primitives/useToastStore';

export const UNDO_WINDOW_MS = 6000;

export function offerUndo(title: string, undo: () => void): void {
  useToastStore.getState().push({ kind: 'info', title, durationMs: UNDO_WINDOW_MS, action: { label: 'Undo', onClick: undo } });
}
