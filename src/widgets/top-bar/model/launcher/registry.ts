/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   registry.ts                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's command registry (L6, ruling LC21). Code-only: a source is an in-repo
// function, and nothing here builds an import() specifier or reads a URL from data. One
// failing source, or one throwing `when`, costs only its own rows.

import type { PaletteCommand } from "../commands";
import type { MenuContext } from "../menuTypes";

/** Called on every render with the live context: the menus read their state when built. */
interface EagerSource {
  id: string;
  load: (ctx: MenuContext) => PaletteCommand[];
}

/** Loaded once, when the launcher first opens, so its chunk stays out of the entry. */
interface LazySource {
  id: string;
  lazy: true;
  /** Drop a row whose label an earlier source already shows: a second "Undo" is noise. */
  yieldsToLabels?: true;
  load: () => Promise<PaletteCommand[]>;
}

export type CommandSource = EagerSource | LazySource;

/** The settled lazy sources, by source id. A source that failed is absent. */
export type LoadedSources = Readonly<Record<string, readonly PaletteCommand[]>>;

export interface CommandRegistry {
  register: (source: CommandSource) => void;
  sources: () => readonly CommandSource[];
}

function isLazy(source: CommandSource): source is LazySource {
  return "lazy" in source;
}

function warnFailed(id: string): void {
  console.warn(`[top-bar] ${id} commands failed to load`);
}

/** An ordered registry; for a repeated source id the first registration wins, with one warning. */
export function createCommandRegistry(): CommandRegistry {
  const sources: CommandSource[] = [];
  return {
    register(source) {
      if (sources.some((known) => known.id === source.id)) {
        console.warn(`[top-bar] command source "${source.id}" is already registered; the first one wins`);
        return;
      }
      sources.push(source);
    },
    sources: () => sources,
  };
}

/** Every lazy source, settled together: a rejected (or throwing) one contributes nothing. */
export async function loadLazySources(sources: readonly CommandSource[]): Promise<LoadedSources> {
  const lazy = sources.filter(isLazy);
  const settled = await Promise.allSettled(lazy.map((source) => Promise.resolve().then(source.load)));
  const loaded: Record<string, readonly PaletteCommand[]> = {};
  settled.forEach((result, index) => {
    if (result.status === "fulfilled") loaded[lazy[index].id] = result.value;
    else warnFailed(lazy[index].id);
  });
  return loaded;
}

function eagerCommands(source: EagerSource, ctx: MenuContext): readonly PaletteCommand[] {
  try {
    return source.load(ctx);
  } catch {
    warnFailed(source.id);
    return [];
  }
}

function isShown(command: PaletteCommand): boolean {
  if (!command.when) return true;
  try {
    return command.when();
  } catch {
    return false;
  }
}

/**
 * Every command in registration order. The first command with an id claims it, so a
 * later source cannot replace a menu row; a lazy source not loaded yet adds nothing.
 */
export function collectCommands(sources: readonly CommandSource[], ctx: MenuContext, loaded: LoadedSources): PaletteCommand[] {
  const seenIds = new Set<string>();
  const seenLabels = new Set<string>();
  const commands: PaletteCommand[] = [];
  for (const source of sources) {
    const yields = isLazy(source) && source.yieldsToLabels === true;
    for (const command of isLazy(source) ? loaded[source.id] ?? [] : eagerCommands(source, ctx)) {
      if (seenIds.has(command.id) || (yields && seenLabels.has(command.label))) continue;
      seenIds.add(command.id);
      if (!isShown(command)) continue;
      seenLabels.add(command.label);
      commands.push(command);
    }
  }
  return commands;
}
