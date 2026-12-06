/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   commands.ts                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { isSubmenu, type MenuAction, type MenuContext, type MenuGroup } from "./menuTypes";
import { buildMenus } from "./menus";
import type { LauncherView } from "./launcher/views";

export interface PaletteCommand {
  id: string;
  label: string;
  group: string;
  accelerator?: string;
  /** Extra words the '>' matcher also matches, ranked below the label. */
  keywords?: string[];
  /** The launcher opens this view instead of calling `run` (L4); other surfaces still call `run`. */
  view?: LauncherView;
  /** Shown only while this holds; a predicate that throws hides the command (LC21). */
  when?: () => boolean;
  /** Exact words that rank this command first (rank.ts); per-account ones join in launcherPrefs.ts. */
  aliases?: string[];
  /** Hidden from root search and never an alias target (rulings LC15, HC39). */
  destructive?: boolean;
  /** "<alias> <text>" runs this with the text (H5); absent = the command takes no argument. */
  runWith?: (args: string) => void;
  /** "<alias> <text>" opens this view built from the text (H5 AI commands); wins over `runWith`. */
  viewWith?: (args: string) => LauncherView;
  run: () => void;
}

function toCommand(action: MenuAction, group: string): PaletteCommand {
  return { id: action.id, label: action.label, group, accelerator: action.accelerator, keywords: action.keywords, run: action.run };
}

/**
 * The commands of one menu, a submenu's children listed under
 * "<menu> › <submenu>". Disabled rows stay: commands are built once, so every
 * `run` guards its own precondition and a disabled one is a safe no-op.
 */
function groupCommands(group: MenuGroup): PaletteCommand[] {
  return group.items.flatMap((item) => (
    isSubmenu(item)
      ? item.children.map((child) => toCommand(child, `${group.label} › ${item.label}`))
      : [toCommand(item, group.label)]
  ));
}

/**
 * Flatten the menubar into a de-duplicated command list for the '>' palette
 * mode, so a single source of truth (the menus) drives both surfaces. The menus
 * list an action in two places: the first one wins, by label. Commands from
 * other sources join in the registry (`launcher/registry.ts`), keyed by id: an
 * anchor whose label equals a menu item's label is a DIFFERENT row.
 */
export function menuCommands(ctx: MenuContext): PaletteCommand[] {
  const seenLabels = new Set<string>();
  return buildMenus(ctx).flatMap(groupCommands).filter((command) => {
    if (seenLabels.has(command.label)) return false;
    seenLabels.add(command.label);
    return true;
  });
}
