/**
 * The client of the bot-file routes (H4): `/context/items` lists, creates,
 * edits (attach with an agent id, detach with null) and archives the caller's
 * skills, rules, commands, notes, style and permissions. Hooks share the route
 * and are left out here. A 404 is the feature switched off (the capability gate
 * answers it locally), so the list is empty rather than an error.
 */

import { AiError } from "./aiContract";
import { requestJson, requestNoContent } from "./aiClient";
import { botFileKind, type BotFileDraft, type BotFileKind } from "@/features/ai/model/botFileKinds";
import { errorWords } from "@/widgets/chat-shell/ui/errorWords";

export interface BotFile extends BotFileDraft {
  id: string;
  kind: BotFileKind;
  /** null: every bot; else a built-in id or the caller's own agent. */
  agentId: string | null;
  version: number;
  updatedAt: string;
}

const ITEMS = "/context/items";
const malformed = (): AiError => new AiError(502, "bad_answer", "The AI service answered something unexpected.");

function parseBotFile(value: unknown): BotFile | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as Record<string, unknown>;
  const texts = ["id", "kind", "slug", "name", "description", "body", "updatedAt"].every((key) => typeof row[key] === "string");
  if (!texts || !botFileKind(String(row.kind))) return null;
  if (row.agentId !== null && row.agentId !== undefined && typeof row.agentId !== "string") return null;
  return {
    id: String(row.id), kind: row.kind as BotFileKind, agentId: (row.agentId as string | null | undefined) ?? null,
    slug: String(row.slug), name: String(row.name), description: String(row.description), body: String(row.body),
    version: typeof row.version === "number" ? row.version : 1, updatedAt: String(row.updatedAt),
  };
}

function checked(value: unknown): BotFile {
  const file = parseBotFile(value);
  if (!file) throw malformed();
  return file;
}

export async function listBotFiles(): Promise<BotFile[]> {
  try {
    const body = await requestJson<{ items?: unknown }>("GET", ITEMS);
    return Array.isArray(body.items) ? body.items.flatMap((row) => parseBotFile(row) ?? []) : [];
  } catch (error) {
    if (error instanceof AiError && error.status === 404) return [];
    throw error;
  }
}

export async function createBotFile(kind: BotFileKind, draft: BotFileDraft, agentId: string | null): Promise<BotFile> {
  return checked(await requestJson<unknown>("POST", ITEMS, { kind, ...draft, agentId }));
}

export async function updateBotFile(id: string, draft: BotFileDraft, agentId: string | null): Promise<BotFile> {
  const { name, description, body } = draft;
  return checked(await requestJson<unknown>("PUT", `${ITEMS}/${encodeURIComponent(id)}`, { name, description, body, agentId }));
}

export const archiveBotFile = (id: string): Promise<void> => requestNoContent("DELETE", `${ITEMS}/${encodeURIComponent(id)}`);

const REFUSALS: Record<string, string> = {
  context_exists: "That bot already has a file of this kind and name. Open it from the Library instead.",
  context_limit: "You reached the number of files allowed. Archive one first.",
  agent_not_found: "That bot is not one you can attach a file to.",
  invalid_slug: "The name is not allowed: use lowercase letters, digits and dashes.",
  invalid_description: "The description is too long or spans several lines.",
  style_too_long: "A style is at most 1200 characters.",
  rule_too_long: "A rule is at most 1200 characters.",
  permissions_invalid: 'Permissions are JSON: {"tool_or_prefix*": "allow, ask or deny"}.',
  command_reserved: "That command name belongs to a built-in command. Pick another.",
  command_template: "A command uses $ARGUMENTS at most once.",
  skill_builtin: "That skill name belongs to a built-in skill. Pick another.",
  rate_limited: "Too many changes in a minute. Wait a moment and try again.",
  not_found: "This file no longer exists, or you can no longer see it.",
};

/** What a failed bot-file call says, in a sentence. */
export function botFileFailure(error: unknown): string {
  if (error instanceof AiError) return REFUSALS[error.code] ?? errorWords(error.code);
  return errorWords("network_error");
}
