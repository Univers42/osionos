/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherChange.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// AI-proposed launcher changes (H5). An answer proposes them only as one
// ```launcher-change JSON block; this parses and checks it and never writes. The
// confirm card shows the exact result and Apply is the only writer (rulings HC37,
// HC40). Every dropped entry leaves a notice, so the user sees what was refused.

import { validateWorkflowSteps } from "@/features/automations/model/workflow";
import type { PaletteCommand } from "../commands";
import { aliasProblem, normaliseLauncherPrefs, type LauncherAlias, type LauncherPrefs, type Quicklink } from "./launcherPrefs";

export interface ProposedWorkflow { name: string; commandIds: string[] }
export interface LauncherChange { aliases: LauncherAlias[]; quicklinks: Quicklink[]; workflows: ProposedWorkflow[] }
export interface ChangeContext {
  targets: readonly Pick<PaletteCommand, "id" | "label" | "destructive">[];
  isKnownCommand: (id: string) => boolean;
}

const BLOCK = /```launcher-change[ \t]*\r?\n([\s\S]*?)\r?\n```/;
const MAX_WORKFLOWS = 8;

function readJson(content: string): Record<string, unknown> | null {
  const body = BLOCK.exec(content)?.[1];
  if (body === undefined) return null;
  try {
    const value: unknown = JSON.parse(body);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function readWorkflow(raw: unknown, context: ChangeContext, notices: string[]): ProposedWorkflow | null {
  const record = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const name = typeof record.name === "string" ? record.name.trim().slice(0, 80) : "";
  if (!name || !Array.isArray(record.commandIds)) {
    notices.push("A malformed workflow was dropped.");
    return null;
  }
  const steps = record.commandIds.map((commandId: unknown) => ({ type: "run_command", commandId }));
  const { actions, dropped } = validateWorkflowSteps(steps, context.isKnownCommand);
  for (const id of dropped) notices.push(`Workflow "${name}": step "${id}" is not a known command and was dropped.`);
  if (actions.length > 0) return { name, commandIds: actions.map((action) => action.commandId) };
  notices.push(`Workflow "${name}" has no valid step and was dropped.`);
  return null;
}

function readWorkflows(raw: unknown, context: ChangeContext, notices: string[]): ProposedWorkflow[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    notices.push("A malformed workflow list was dropped.");
    return [];
  }
  if (raw.length > MAX_WORKFLOWS) notices.push(`Only ${MAX_WORKFLOWS} workflows are kept.`);
  return raw.slice(0, MAX_WORKFLOWS).flatMap((item) => readWorkflow(item, context, notices) ?? []);
}

/** The checked change proposed in `content`, or null when it holds no launcher-change block. */
export function parseLauncherChange(content: string, context: ChangeContext): { change: LauncherChange; notices: string[] } | null {
  const raw = readJson(content);
  if (!raw) return null;
  const { prefs, notices } = normaliseLauncherPrefs(raw);
  const aliases = prefs.aliases.filter((alias) => {
    const problem = aliasProblem(alias, context.targets);
    if (problem) notices.push(problem);
    return !problem;
  });
  const workflows = readWorkflows(raw.workflows, context, notices);
  return { change: { aliases, quicklinks: prefs.quicklinks, workflows }, notices };
}

/** `prefs` with the change's aliases and quicklinks; a proposal replaces an entry using the same word. */
export function mergeLauncherChange(prefs: LauncherPrefs, change: LauncherChange): LauncherPrefs {
  const words = new Set(change.aliases.map((alias) => alias.alias.toLowerCase()));
  const keywords = new Set(change.quicklinks.map((link) => link.keyword.toLowerCase()));
  const ids = new Set(change.quicklinks.map((link) => link.id));
  return {
    aliases: [...prefs.aliases.filter((alias) => !words.has(alias.alias.toLowerCase())), ...change.aliases],
    quicklinks: [...prefs.quicklinks.filter((link) => !keywords.has(link.keyword.toLowerCase()) && !ids.has(link.id)), ...change.quicklinks],
  };
}
