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
