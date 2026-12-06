/**
 * The signed-in user's bot files (H4), shared by the Library rows, the editor
 * and the agent form: listed once per user, then changed in place by a save or
 * an archive, so every view subscribed to the store shows the edit at once.
 *
 * Caveat: listed once per user per tab — a file changed from another tab shows
 * after a reload here. A failed list leaves the list empty and logs a warning.
 */

import { create } from "zustand";

import {
  archiveBotFile, createBotFile, listBotFiles, updateBotFile, type BotFile,
} from "@/features/ai/api/botFilesClient";
import type { BotFileDraft, BotFileKind } from "./botFileKinds";

export interface BotFileSave {
  /** Absent: a new file. */
  id?: string;
  kind: BotFileKind;
  draft: BotFileDraft;
  agentId: string | null;
}

interface BotFilesState {
  userId: string | null;
  files: readonly BotFile[];
  ensure: (userId: string) => void;
  save: (input: BotFileSave) => Promise<BotFile>;
  archive: (id: string) => Promise<void>;
}

export const useBotFilesStore = create<BotFilesState>((set, get) => ({
  userId: null,
  files: [],
  ensure: (userId) => {
    if (get().userId === userId) return;
    set({ userId, files: [] });
    listBotFiles().then(
      (files) => { if (get().userId === userId) set({ files }); },
      (error: unknown) => console.warn("[bot files] unavailable", error),
    );
  },
  save: async ({ id, kind, draft, agentId }) => {
    const saved = id ? await updateBotFile(id, draft, agentId) : await createBotFile(kind, draft, agentId);
    const files = get().files;
    const known = files.some((file) => file.id === saved.id);
    set({ files: known ? files.map((file) => (file.id === saved.id ? saved : file)) : [...files, saved] });
    return saved;
  },
  archive: async (id) => {
    await archiveBotFile(id);
    set({ files: get().files.filter((file) => file.id !== id) });
  },
}));
