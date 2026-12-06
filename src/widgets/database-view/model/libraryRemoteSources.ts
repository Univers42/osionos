/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   libraryRemoteSources.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/29 12:00:00 by dlesieur          #+#    #+#             */
/*                                                                            */
/* ************************************************************************** */

/**
 * The Library rows that live on the AI service: workspace skills, agents and
 * slash commands. Agents are asked for only when the workspace has agents on
 * (a 404 on its agent settings means the deployment has them off), and they
 * are kept per user AND workspace: a user-scope agent is its owner's alone, so
 * the next user on this tab asks again. Skills are member-readable and kept per
 * workspace; commands are the same built-ins for everyone.
 *
 * Uploads come from the bridge (GET /api/media), kept per user: the list is the
 * session owner's, so nobody else's uploads are ever asked for.
 *
 * Caveat: each AI list is fetched once per tab — an agent or skill made after the
 * first load shows after a page reload, not live. Uploads are asked for again once
 * the list is older than MEDIA_FRESH_MS (the signed links last at least an hour), so
 * an upload made elsewhere can take that long to appear here.
 */

import type { AiAgent } from "@/features/ai/api/aiContract";
import { getAgentSettings, listAgents, listCommands, listWorkspaceSkills } from "@/features/ai/api/aiClient";
import { isAgentsOff } from "@/features/ai/model/agentForm";
import { API_BASE } from "@/shared/api/client";
import { fetchAllMedia, type MediaItem } from "@/shared/lib/media/mediaList";
import type { LibraryAgent, LibraryCommand, LibrarySkill } from "./libraryDatabaseModel";

export interface LibraryRemote {
  skills: readonly LibrarySkill[];
  /** Null while the workspace's agents are off or not known yet: no rows, no tab. */
  agents: readonly LibraryAgent[] | null;
  commands: readonly LibraryCommand[];
  media: readonly MediaItem[];
}

const skillsByWorkspace = new Map<string, readonly LibrarySkill[]>();
const agentsByUserWorkspace = new Map<string, readonly LibraryAgent[]>();
let commands: readonly LibraryCommand[] = [];
const mediaByUser = new Map<string, { items: readonly MediaItem[]; at: number }>();
const MEDIA_FRESH_MS = 30 * 60 * 1000;
const requested = new Set<string>();

function once(key: string, load: () => Promise<void>, onLoaded: () => void): void {
  if (requested.has(key)) return;
  requested.add(key);
  load().then(onLoaded, (error: unknown) => console.warn(`[library] ${key.split(":")[0]} unavailable`, error));
}

/** The agents this workspace's Library lists: built-ins, the viewer's own, the workspace's. */
function libraryAgent(workspaceId: string) {
  return (agent: AiAgent): LibraryAgent[] => {
    if (agent.kind !== "custom") return [{ id: agent.id, name: agent.name, scope: "builtin" }];
    if (agent.archived || (agent.scope === "workspace" && agent.workspaceId !== workspaceId)) return [];
    return [{ id: agent.id, name: agent.name, scope: agent.scope }];
  };
}

async function loadAgents(key: string, workspaceId: string): Promise<void> {
  const settings = await getAgentSettings(workspaceId).catch((error: unknown) => {
    if (isAgentsOff(error)) return null;
    throw error;
  });
  if (!settings?.agents_enabled) return;
  agentsByUserWorkspace.set(key, (await listAgents()).flatMap(libraryAgent(workspaceId)));
}

function loadMedia(userId: string, onLoaded: () => void): void {
  if (!API_BASE) return;
  const key = `media:${userId}`;
  const known = mediaByUser.get(userId);
  if (known && Date.now() - known.at > MEDIA_FRESH_MS) requested.delete(key);
  once(key, async () => { mediaByUser.set(userId, { items: await fetchAllMedia(), at: Date.now() }); }, onLoaded);
}

/** The upload a Media row stands for, with its signed link; null until listed. */
export function libraryMediaItem(userId: string, url: string): MediaItem | null {
  return mediaByUser.get(userId)?.items.find((item) => item.url === url) ?? null;
}

/** Drops one upload from the cached list (a removal in its undo window). */
export function hideLibraryMedia(userId: string, url: string): void {
  const known = mediaByUser.get(userId);
  if (known) mediaByUser.set(userId, { ...known, items: known.items.filter((item) => item.url !== url) });
}

/** Forgets the cached list so the next read asks the bridge again. */
export function refreshLibraryMedia(userId: string): void {
  mediaByUser.delete(userId);
  requested.delete(`media:${userId}`);
}

/** What is known now; the first call for a user and workspace starts the fetches,
 *  and `onLoaded` runs once each one lands. */
export function libraryRemote(userId: string, workspaceId: string, onLoaded: () => void): LibraryRemote {
  const agentsKey = `${userId}:${workspaceId}`;
  once(`skills:${workspaceId}`, async () => {
    const skills = await listWorkspaceSkills(workspaceId);
    skillsByWorkspace.set(workspaceId, skills.map(({ id, name, updatedAt }) => ({ id, name, updatedAt })));
  }, onLoaded);
  once(`agents:${agentsKey}`, () => loadAgents(agentsKey, workspaceId), onLoaded);
  once("commands", async () => {
    commands = (await listCommands("chat")).map(({ name }) => ({ name }));
  }, onLoaded);
  loadMedia(userId, onLoaded);
  return {
    skills: skillsByWorkspace.get(workspaceId) ?? [],
    agents: agentsByUserWorkspace.get(agentsKey) ?? null,
    commands,
    media: mediaByUser.get(userId)?.items ?? [],
  };
}
