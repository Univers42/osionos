/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   automationRows.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// "Run anything" (H5): every registry command and every custom automation as a launcher
// row. Code-only (LC21): a row runs a Command object from ALL_COMMANDS, never an id read
// from data, and a custom automation's ids were validated by the store (HC38).

import { ALL_COMMANDS } from "@/features/automations/model/commandRegistry";
import { automationSteps, buildCommandContext, confirmDestructiveStep } from "@/features/automations/model/runAutomation";
import type { Automation, Command } from "@/features/automations/model/types";
import { useAutomationStore } from "@/features/automations/model/useAutomationStore";
import { runWorkflow } from "@/features/automations/model/workflow";

import type { PaletteCommand } from "../commands";
import { savedFocusRestorer } from "../focusReturn";

// The launcher closes in the same event that runs the row; the steps run on the next task,
// once the editor holds focus and caret again, so `activeElement` is the block they act on.
// Every destructive step confirms here, even a lone one (HC39): a launcher row is never the
// Delete key.
function runLater(steps: readonly Command[]): () => void {
  return () => {
    const restore = savedFocusRestorer();
    setTimeout(() => {
      restore();
      void runWorkflow(steps, buildCommandContext(null), confirmDestructiveStep);
    }, 0);
  };
}

function commandRow(command: Command): PaletteCommand {
  return {
    id: `run.${command.id}`,
    label: command.title,
    group: "Run",
    keywords: [command.category],
    destructive: command.destructive,
    run: runLater([command]),
  };
}

function automationRow(automation: Automation): PaletteCommand {
  const steps = automationSteps(automation);
  return {
    id: `run.automation.${automation.id}`,
    label: automation.name,
    group: "Workflows",
    keywords: steps.map((step) => step.title),
    destructive: steps.some((step) => step.destructive === true) || undefined,
    run: runLater(steps),
  };
}

/** Registry commands, then the enabled custom automations that resolve to at least one step. */
export function automationRows(): PaletteCommand[] {
  const custom = useAutomationStore.getState().custom.filter((automation) => automation.enabled && automationSteps(automation).length > 0);
  return [...ALL_COMMANDS.map(commandRow), ...custom.map(automationRow)];
}
