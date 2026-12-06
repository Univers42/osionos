/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   runAutomation.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The one way an automation runs, from a key (the dispatcher) or from the launcher (H5).

import { useBlockSelection } from "@/features/block-editor/model/blockSelectionStore";
import { useEditorCommandBus } from "@/features/block-editor/model/editorCommandBus";

import { commandById } from "./commandRegistry";
import type { Automation, Command, CommandContext } from "./types";
import { startAutomation, type ConfirmStep } from "./workflow";

/** The context a command sees now; `event` is null when no key started it. */
export function buildCommandContext(event: KeyboardEvent | null): CommandContext {
  const selection = useBlockSelection.getState();
  return {
    event,
    handle: useEditorCommandBus.getState().active,
    selection: { ids: selection.ids, pageId: selection.pageId, sourceKey: selection.activeSourceKey },
    activeElement: document.activeElement,
  };
}

/** The registry commands of `automation`, in order; ids the store dropped never reach here. */
export function automationSteps(automation: Automation): Command[] {
  return automation.actions.flatMap((action) => {
    const command = commandById[action.commandId];
    return command ? [command] : [];
  });
}

// The native confirm is the platform rung: the app has no shared confirm dialog, and a
// destructive step must never run on a dismissed or unseen prompt (ruling HC39).
export const confirmDestructiveStep: ConfirmStep = (command) =>
  Promise.resolve(window.confirm(`This workflow will run "${command.title}", which can't be undone here. Continue?`));

/** Runs `automation`; false = not handled. `claim` fires first, before any step runs. */
export function runAutomation(automation: Automation, ctx: CommandContext, claim: () => void = () => {}): boolean {
  return startAutomation(automationSteps(automation), ctx, confirmDestructiveStep, claim);
}
