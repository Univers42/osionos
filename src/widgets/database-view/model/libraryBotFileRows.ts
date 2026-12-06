/**
 * The Library rows for bot files (H4): each of the viewer's skills, rules,
 * commands, notes, style and permissions is a User, Private row of its kind,
 * with a Bot cell naming the bot it is attached to ("All bots" when none).
 * The Bot column's options are every listed agent, plus any agent a file names
 * that the list does not carry (archived, or the list has not landed yet).
 */

import type { BotFile } from "@/features/ai/api/botFilesClient";
import { botFileKind, type BotFileKind } from "@/features/ai/model/botFileKinds";
import type { LibraryAgent, LibraryCategory, LibraryItemRow } from "./libraryDatabaseModel";

export const BOT_FILE_ROW_PREFIX = "botfile:";
export const ALL_BOTS_OPTION = "bot-all";
export const botOptionId = (agentId: string | null): string => (agentId ? `bot-${agentId}` : ALL_BOTS_OPTION);

const ICONS: Record<BotFileKind, string> = { skill: "✨", rule: "📏", command: "⌨️", notes: "🗒️", style: "🎨", permissions: "🔒" };

/** The bot file a row stands for; null for any other row. */
export function botFileIdOfRow(rowId: string): string | null {
  return rowId.startsWith(BOT_FILE_ROW_PREFIX) && rowId.length > BOT_FILE_ROW_PREFIX.length ? rowId.slice(BOT_FILE_ROW_PREFIX.length) : null;
}

export function botFileRows(files: readonly BotFile[]): LibraryItemRow[] {
  return files.map((file) => {
    const label = botFileKind(file.kind)?.label ?? "Rule";
    return {
      id: `${BOT_FILE_ROW_PREFIX}${file.id}`, icon: ICONS[file.kind], at: file.updatedAt,
      // Notes, style and permissions are one per bot: the Bot cell says whose.
      name: file.slug === file.kind ? label : file.name,
      category: label as LibraryCategory, scope: "User", access: "Private", bot: botOptionId(file.agentId),
    };
  });
}

export function libraryBotOptions(agents: readonly LibraryAgent[], files: readonly BotFile[]): { id: string; value: string }[] {
  const out = [{ id: ALL_BOTS_OPTION, value: "All bots" }, ...agents.map((agent) => ({ id: botOptionId(agent.id), value: agent.name }))];
  const known = new Set(out.map((option) => option.id));
  for (const file of files) {
    const id = botOptionId(file.agentId);
    if (!known.has(id)) {
      known.add(id);
      out.push({ id, value: file.agentId ?? "All bots" });
    }
  }
  return out;
}

/** The bots a file can attach to: the built-ins and the viewer's own agents, never a workspace one. */
export function botChoices(agents: readonly LibraryAgent[]): { id: string; name: string }[] {
  return agents.filter((agent) => agent.scope !== "workspace").map(({ id, name }) => ({ id, name }));
}
