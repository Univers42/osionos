/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   workflow.ts                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Workflows (H5): an automation's actions run in order. Steps are registry command
// ids checked at load, so an unknown id is dropped and named, never run (ruling
// HC38). A destructive step waits for a confirm; a refusal stops the rest, since
// later steps may depend on it (ruling HC39). Steps only call registry commands,
// so a workflow writes nothing a command cannot (ruling HC40).

import type { Automation, AutomationAction, Command, CommandContext, CommandId } from "./types";

export const MAX_WORKFLOW_STEPS = 20;

/** The valid steps of `raw`, in order, and the ids (or a placeholder) of those dropped. */
export function validateWorkflowSteps(raw: readonly unknown[], isKnown: (id: string) => boolean): { actions: AutomationAction[]; dropped: string[] } {
  const actions: AutomationAction[] = [];
  const dropped: string[] = [];
  for (const step of raw) {
    const record = typeof step === "object" && step !== null ? (step as Record<string, unknown>) : null;
    const commandId = record?.type === "run_command" && typeof record.commandId === "string" ? record.commandId : null;
    if (commandId === null) dropped.push("(malformed step)");
    else if (!isKnown(commandId) || actions.length >= MAX_WORKFLOW_STEPS) dropped.push(commandId);
    else actions.push({ type: "run_command", commandId: commandId as CommandId });
  }
  return { actions, dropped };
}

/** Stored or imported automations with every step checked; one left with no step is dropped. */
export function cleanAutomations(raw: readonly unknown[], isKnown: (id: string) => boolean): { automations: Automation[]; dropped: string[] } {
  const automations: Automation[] = [];
  const dropped: string[] = [];
  for (const entry of raw) {
    const record = typeof entry === "object" && entry !== null ? (entry as Partial<Automation>) : null;
    if (!record || typeof record.id !== "string" || !record.trigger || !Array.isArray(record.actions)) {
      dropped.push("(malformed automation)");
      continue;
    }
    const steps = validateWorkflowSteps(record.actions, isKnown);
    dropped.push(...steps.dropped);
    if (steps.actions.length > 0) automations.push({ ...(record as Automation), actions: steps.actions });
  }
  return { automations, dropped };
}

export type ConfirmStep = (command: Command) => Promise<boolean>;

/** Runs `steps` in order; resolves with how many ran and whether a refused confirm stopped it. */
export async function runWorkflow(steps: readonly Command[], ctx: CommandContext, confirm: ConfirmStep): Promise<{ ran: number; stopped: boolean }> {
  let ran = 0;
  for (const command of steps) {
    if (command.destructive && !(await confirm(command))) return { ran, stopped: true };
    if (command.enabled && !command.enabled(ctx)) continue;
    command.run(ctx);
    ran += 1;
  }
  return { ran, stopped: false };
}

/**
 * Starts an automation's resolved `steps`; false = not handled, so the key stays native.
 * The first step's guard decides, as the single-command dispatcher always did. One step
 * runs synchronously without a confirm, so the Delete key behaves exactly as before H5;
 * several steps run as a workflow. `claim` fires before anything runs (preventDefault).
 */
export function startAutomation(steps: readonly Command[], ctx: CommandContext, confirm: ConfirmStep, claim: () => void): boolean {
  const first = steps[0];
  if (!first || (first.enabled && !first.enabled(ctx))) return false;
  claim();
  if (steps.length === 1) first.run(ctx);
  else void runWorkflow(steps, ctx, confirm);
  return true;
}
