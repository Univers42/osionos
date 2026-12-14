/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherPrefs.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Per-account launcher aliases and quicklinks (H5). Every entry is checked at load
// and dropped with a notice when malformed, so a stale or hand-edited copy never
// reaches the rows. An alias ranks first on an exact match (rank.ts), so it may
// never target or shadow a destructive command (ruling HC39).

import { isSearchTemplate } from "@/shared/lib/webTab";

import type { PaletteCommand } from "../commands";
import { isQuicklinkTemplate } from "./quicklinks";

export interface LauncherAlias { alias: string; commandId: string }
export interface Quicklink { id: string; name: string; keyword: string; template: string }
/** `searchEngine` is the web search template (ADR 0111 BD7); absent means the default engine. */
export interface LauncherPrefs { aliases: LauncherAlias[]; quicklinks: Quicklink[]; searchEngine?: string }

type AliasTarget = Pick<PaletteCommand, "id" | "label" | "destructive">;

export const MAX_ALIASES = 64;
export const MAX_QUICKLINKS = 32;
const WORD = /^[a-z0-9][a-z0-9._-]{0,31}$/i;
const MAX_TEMPLATE = 2048;
const MAX_NAME = 60;

export const EMPTY_LAUNCHER_PREFS: LauncherPrefs = { aliases: [], quicklinks: [] };

/** Why `alias` cannot be used against `targets`, or null when it can. */
export function aliasProblem(alias: LauncherAlias, targets: readonly AliasTarget[]): string | null {
  if (!WORD.test(alias.alias)) return `Alias "${alias.alias}" must be one word of letters, digits, dots or dashes.`;
  const target = targets.find((command) => command.id === alias.commandId);
  if (!target) return `Alias "${alias.alias}" names an unknown command.`;
  if (target.destructive) return `Alias "${alias.alias}" cannot run a destructive command.`;
  const word = alias.alias.toLowerCase();
  const shadowed = targets.some((command) => command.destructive && (command.id.toLowerCase() === word || command.label.toLowerCase() === word));
  return shadowed ? `Alias "${alias.alias}" would hide a destructive command.` : null;
}

/** The commands with their aliases attached; a forbidden or repeated alias is skipped. */
export function applyAliases<T extends AliasTarget & { aliases?: string[] }>(commands: readonly T[], aliases: readonly LauncherAlias[]): T[] {
  const byTarget = new Map<string, string[]>();
  const used = new Set<string>();
  for (const alias of aliases) {
    const word = alias.alias.toLowerCase();
    if (used.has(word) || aliasProblem(alias, commands)) continue;
    used.add(word);
    byTarget.set(alias.commandId, [...(byTarget.get(alias.commandId) ?? []), word]);
  }
  return commands.map((command) => {
    const extra = byTarget.get(command.id);
    return extra ? { ...command, aliases: [...(command.aliases ?? []), ...extra] } : command;
  });
}

/** Every alias, the code's first then the user's, through the one check (HC39). */
export function withCheckedAliases<T extends AliasTarget & { aliases?: string[] }>(commands: readonly T[], user: readonly LauncherAlias[]): T[] {
  const declared = commands.flatMap((command) => (command.aliases ?? []).map((alias) => ({ alias, commandId: command.id })));
  const bare = commands.map((command) => (command.aliases ? { ...command, aliases: undefined } : command));
  return applyAliases(bare, [...declared, ...user]);
}

/** "<alias> <text>": the command whose alias is the first word, and the rest as its argument. */
export function aliasInvocation<T extends Pick<PaletteCommand, "aliases" | "runWith" | "viewWith">>(query: string, commands: readonly T[]): { command: T; args: string } | null {
  const match = /^\s*(\S+)\s+(\S[\s\S]*?)\s*$/.exec(query);
  if (!match) return null;
  const word = match[1].toLowerCase();
  const command = commands.find((candidate) => (candidate.runWith || candidate.viewWith) && candidate.aliases?.some((alias) => alias.toLowerCase() === word));
  return command ? { command, args: match[2] } : null;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown, max: number): string | null => (typeof value === "string" && value.trim() && value.length <= max ? value.trim() : null);

function readAlias(raw: unknown): LauncherAlias | null {
  if (!isRecord(raw)) return null;
  const alias = text(raw.alias, 32);
  const commandId = text(raw.commandId, 120);
  return alias && commandId && WORD.test(alias) ? { alias, commandId } : null;
}

function readQuicklink(raw: unknown): Quicklink | null {
  if (!isRecord(raw)) return null;
  const id = text(raw.id, 64);
  const name = text(raw.name, MAX_NAME);
  const keyword = text(raw.keyword, 32);
  const template = text(raw.template, MAX_TEMPLATE);
  if (!id || !name || !keyword || !template || !WORD.test(keyword) || !isQuicklinkTemplate(template)) return null;
  return { id, name, keyword, template };
}

function readList<T>(raw: unknown, read: (item: unknown) => T | null, max: number, label: string, notices: string[]): T[] {
  if (!Array.isArray(raw)) return [];
  const kept: T[] = [];
  for (const item of raw) {
    const value = read(item);
    if (value && kept.length < max) kept.push(value);
    else notices.push(value ? `Only ${max} ${label}s are kept.` : `A malformed ${label} was dropped.`);
  }
  return kept;
}

export const REFUSED_ENGINE = "The web search engine was refused because it is not an https address with {query} in it.";

function readSearchEngine(raw: unknown, notices: string[]): { searchEngine?: string } {
  if (raw === undefined || raw === null) return {};
  if (typeof raw === "string" && isSearchTemplate(raw)) return { searchEngine: raw };
  notices.push(REFUSED_ENGINE);
  return {};
}

/** The prefs in `raw`, shape-checked; every dropped entry leaves a notice. */
export function normaliseLauncherPrefs(raw: unknown): { prefs: LauncherPrefs; notices: string[] } {
  const notices: string[] = [];
  if (!isRecord(raw)) return { prefs: { aliases: [], quicklinks: [] }, notices };
  return {
    prefs: {
      aliases: readList(raw.aliases, readAlias, MAX_ALIASES, "alias", notices),
      quicklinks: readList(raw.quicklinks, readQuicklink, MAX_QUICKLINKS, "quicklink", notices),
      ...readSearchEngine(raw.searchEngine, notices),
    },
    notices,
  };
}

/** `local` then the server entries whose key it lacks: this device's edit wins, nothing is lost (ruling HC41). */
export function unionByKey<T>(local: readonly T[], server: readonly T[], key: (item: T) => string): T[] {
  const seen = new Set(local.map(key));
  return [...local, ...server.filter((item) => !seen.has(key(item)))];
}

// The engine is one value, not a list, so there is nothing to union: the account copy wins,
// which is how a choice made on another device arrives here.
// Caveat: an engine saved here while the bridge refused the write is replaced by the account's
// engine at the next sync; it is kept only when the account has none.
export function mergeLauncherPrefs(local: LauncherPrefs, server: LauncherPrefs): LauncherPrefs {
  const searchEngine = server.searchEngine ?? local.searchEngine;
  return {
    aliases: unionByKey(local.aliases, server.aliases, (alias) => alias.alias.toLowerCase()).slice(0, MAX_ALIASES),
    quicklinks: unionByKey(local.quicklinks, server.quicklinks, (link) => link.id).slice(0, MAX_QUICKLINKS),
    ...(searchEngine === undefined ? {} : { searchEngine }),
  };
}
