/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   pageConfigStore.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/04/28 22:24:31 by dlesieur          #+#    #+#             */
/*   Updated: 2026/05/13 19:18:51 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Block } from '@/entities/block';
import type { Background } from '@/shared/lib/background/background';

import { api } from '@/shared/api/client';
import { useUserStore } from '@/features/auth/model/useUserStore';
import { noticingJsonStorage, trySetItem } from '@/shared/lib/storage-full/noticingWrite';
import { setItemEvictingPageCaches } from '@/store/pageStore.helpers';
import { shrinkConfigForApi } from './pageConfigBudget';
import { EXTRA_PAGE_FONTS, type ExtraPageFont } from './pageFontCatalog';

export type PageFont = 'default' | 'serif' | 'mono' | ExtraPageFont;

export interface PageCssTokens {
  fontFamily: string;
  fontSizeScale: number;
  contentMaxWidth: string;
  contentPaddingInline: string;
}

export interface PageActionEvent {
  action: string;
  userId: string;
  pageId: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

export interface PageVersion {
  id: string;
  userId: string;
  pageId: string;
  title: string;
  content: Block[];
  createdAt: string;
  label: string;
}

export interface PageTranslation {
  id: string;
  userId: string;
  pageId: string;
  locale: string;
  label: string;
  title: string;
  content: Block[];
  createdAt: string;
}

export interface PageConnection {
  id: string;
  name: string;
  status: 'connected' | 'disabled';
  updatedAt: string;
}

export interface PageAnalytics {
  views: number;
  actions: number;
  copies: number;
  imports: number;
  exports: number;
  translations: number;
  presentations: number;
  duplicates: number;
  lastActionAt?: string;
}

export interface PageConfig {
  font: PageFont;
  smallText: boolean;
  fullWidth: boolean;
  /** The "On this page" rail on the right edge; on unless the page turns it off. */
  showOutline: boolean;
  /** The property rows under the title; on unless the page turns them off. */
  showProperties: boolean;
  /** The In folder / Mentions / Related block under them; on unless turned off (#250). */
  showConnections: boolean;
  locked: boolean;
  presentationMode: boolean;
  rawMode: boolean;
  showLineNumbers: boolean;
  notifications: {
    comments: boolean;
  };
  connections: PageConnection[];
  analytics: PageAnalytics;
  versions: PageVersion[];
  translations: PageTranslation[];
  activeTranslation?: {
    id: string;
    locale: string;
    label: string;
  };
  lastAction?: PageActionEvent;
  cssTokens: PageCssTokens;
  /** The page's own background (H3); null or absent falls back to the workspace default. */
  background?: Background | null;
}

interface PageConfigStore {
  configs: Record<string, PageConfig>;
  getConfig: (userId: string, pageId: string) => PageConfig;
  /** Reads the page's settings saved from any browser (#253). */
  hydrateConfig: (userId: string, pageId: string) => Promise<void>;
  updateConfig: (userId: string, pageId: string, updates: Partial<PageConfig>) => Promise<void>;
  recordAction: (
    userId: string,
    pageId: string,
    action: string,
    metadata?: Record<string, unknown>,
  ) => Promise<void>;
  addVersion: (
    userId: string,
    pageId: string,
    version: Omit<PageVersion, 'id' | 'userId' | 'pageId' | 'createdAt'>,
  ) => Promise<PageVersion>;
}

export const DEFAULT_PAGE_CONFIG: PageConfig = {
  font: 'default',
  smallText: false,
  fullWidth: false,
  showOutline: true,
  showProperties: true,
  showConnections: true,
  locked: false,
  presentationMode: false,
  rawMode: false,
  showLineNumbers: false,
  notifications: {
    comments: false,
  },
  connections: [],
  analytics: {
    views: 0,
    actions: 0,
    copies: 0,
    imports: 0,
    exports: 0,
    translations: 0,
    presentations: 0,
    duplicates: 0,
  },
  versions: [],
  translations: [],
  cssTokens: {
    fontFamily: 'var(--osio-font-ui)',
    fontSizeScale: 1,
    contentMaxWidth: '900px',
    contentPaddingInline: 'clamp(16px, 11%, 96px)',
  },
};

// The page font option is a pointer to a type token, resolved by the browser at
// render time, so a stored 'serif' follows the design system and no page data
// needs migrating.
const PAGE_FONT_FAMILY: Record<PageFont, string> = {
  default: 'var(--osio-font-ui)',
  serif: 'var(--osio-font-heading)',
  mono: 'var(--osio-font-family-mono)',
  ...(Object.fromEntries(EXTRA_PAGE_FONTS.map((font) => [font.id, font.family])) as Record<ExtraPageFont, string>),
};

function buildCssTokens(config: PageConfig): PageCssTokens {
  const fontFamily = PAGE_FONT_FAMILY[config.font] ?? PAGE_FONT_FAMILY.default;

  return {
    fontFamily,
    fontSizeScale: config.smallText ? 0.8 : 1,
    contentMaxWidth: config.fullWidth ? 'none' : '900px',
    contentPaddingInline: config.fullWidth ? 'clamp(16px, 4vw, 48px)' : 'clamp(16px, 11%, 96px)',
  };
}

export function resolvePageConfig(config?: PageConfig, updates: Partial<PageConfig> = {}): PageConfig {
  const next = {
    ...DEFAULT_PAGE_CONFIG,
    ...config,
    ...updates,
    notifications: {
      ...DEFAULT_PAGE_CONFIG.notifications,
      ...config?.notifications,
      ...updates.notifications,
    },
    analytics: {
      ...DEFAULT_PAGE_CONFIG.analytics,
      ...config?.analytics,
      ...updates.analytics,
    },
    connections: updates.connections ?? config?.connections ?? DEFAULT_PAGE_CONFIG.connections,
    versions: updates.versions ?? config?.versions ?? DEFAULT_PAGE_CONFIG.versions,
    translations: updates.translations ?? config?.translations ?? DEFAULT_PAGE_CONFIG.translations,
    activeTranslation: updates.activeTranslation ?? config?.activeTranslation,
  };

  return {
    ...next,
    cssTokens: buildCssTokens(next),
  };
}

export function pageConfigKey(userId: string, pageId: string): string {
  return `${userId}:${pageId}`;
}

async function persistPageConfigToApi(pageId: string, config: PageConfig) {
  const state = useUserStore.getState();
  const jwt = state.activePageJwt() || state.activeJwt();
  if (!jwt) return;

  try {
    await api.patch(`/api/pages/${pageId}/config`, { config: shrinkConfigForApi(config) }, jwt);
  } catch {
    // Offline mode keeps the persisted Zustand copy. The API endpoint can sync later.
  }
}

/** Server settings over the local copy: a save always reaches the server, so its
 *  row is the newest. Version snapshots stay local, the server never stores them. */
export function mergeServerPageConfig(
  local: PageConfig | undefined,
  server: Partial<PageConfig> | null | undefined,
): PageConfig | null {
  if (!server || Object.keys(server).length === 0) return null;
  const merged = resolvePageConfig(local, server);
  return JSON.stringify(merged) === JSON.stringify(resolvePageConfig(local)) ? null : merged;
}

const MAX_PERSISTED_VERSIONS = 10;

/** Returns the persisted blob with each page's version snapshots capped to
 *  `perPageLimit`, used to shed weight when localStorage is over quota. */
function capVersionsInPersistedValue(value: string, perPageLimit: number): string {
  const parsed = JSON.parse(value);
  const configs = parsed?.state?.configs as Record<string, { versions?: unknown[] }> | undefined;
  if (configs) {
    for (const key of Object.keys(configs)) {
      const config = configs[key];
      if (config && Array.isArray(config.versions)) config.versions = config.versions.slice(0, perPageLimit);
    }
  }
  return JSON.stringify(parsed);
}

/**
 * Page settings are user content (ADR 0056 A6): on quota the disposable version
 * snapshots go first (10 → 3 → 1), then the last attempt (no snapshots) makes room
 * from the page caches. A write refused even then shows the storage-full notice.
 * Candidates are built lazily: each cap is a full parse+stringify of a multi-MB
 * blob, so the happy path (the ~1.8 s version autosave) costs one setItem.
 * Caveat: the version snapshots shed on quota are gone for good, and the page caches
 * evicted for room are refetched from the server on the next open; when the other keys
 * fill the origin, eviction frees too little and the notice is the only outcome.
 */
function writeSheddingVersions(name: string, value: string): boolean {
  for (const limit of [null, 3, 1] as const) {
    if (trySetItem(name, limit === null ? value : capVersionsInPersistedValue(value, limit))) return true;
  }
  return setItemEvictingPageCaches(name, capVersionsInPersistedValue(value, 0));
}

export const usePageConfigStore = create<PageConfigStore>()(
  persist(
    (set, get) => ({
      configs: {},
      getConfig: (userId, pageId) => resolvePageConfig(get().configs[pageConfigKey(userId, pageId)]),
      hydrateConfig: async (userId, pageId) => {
        const session = useUserStore.getState();
        const jwt = session.activePageJwt() || session.activeJwt();
        if (!jwt) return;
        let server: Partial<PageConfig> | undefined;
        try {
          ({ config: server } = await api.get<{ config?: Partial<PageConfig> }>(`/api/pages/${pageId}/config`, jwt));
        } catch {
          return; // Offline: the local copy stands, as it does for a failed save.
        }
        const key = pageConfigKey(userId, pageId);
        const merged = mergeServerPageConfig(get().configs[key], server);
        if (merged) set((state) => ({ configs: { ...state.configs, [key]: merged } }));
      },
      updateConfig: async (userId, pageId, updates) => {
        const key = pageConfigKey(userId, pageId);
        const nextConfig = resolvePageConfig(get().configs[key], updates);
        // Opening a page re-announced its settings, and each one was a PATCH (#262).
        if (JSON.stringify(nextConfig) === JSON.stringify(resolvePageConfig(get().configs[key]))) return;

        set((state) => ({
          configs: {
            ...state.configs,
            [key]: nextConfig,
          },
        }));

        await persistPageConfigToApi(pageId, nextConfig);
      },
      recordAction: async (userId, pageId, action, metadata) => {
        const key = pageConfigKey(userId, pageId);
        const current = resolvePageConfig(get().configs[key]);
        const event: PageActionEvent = {
          action,
          userId,
          pageId,
          createdAt: new Date().toISOString(),
          metadata,
        };

        const nextAnalytics: PageAnalytics = {
          ...current.analytics,
          actions: current.analytics.actions + 1,
          lastActionAt: event.createdAt,
        };
        if (action === 'copy_link' || action === 'copy_page_contents') nextAnalytics.copies += 1;
        if (action === 'import') nextAnalytics.imports += 1;
        if (action === 'export') nextAnalytics.exports += 1;
        if (action === 'translate') nextAnalytics.translations += 1;
        if (action === 'present') nextAnalytics.presentations += 1;
        if (action === 'duplicate') nextAnalytics.duplicates += 1;

        const nextConfig = resolvePageConfig(current, {
          analytics: nextAnalytics,
          lastAction: event,
        });

        set((state) => ({
          configs: {
            ...state.configs,
            [key]: nextConfig,
          },
        }));

        await persistPageConfigToApi(pageId, nextConfig);
      },
      addVersion: async (userId, pageId, version) => {
        const key = pageConfigKey(userId, pageId);
        const current = resolvePageConfig(get().configs[key]);
        const nextVersion: PageVersion = {
          ...version,
          id: crypto.randomUUID(),
          userId,
          pageId,
          createdAt: new Date().toISOString(),
        };
        const nextConfig = resolvePageConfig(current, {
          versions: [nextVersion, ...current.versions].slice(0, MAX_PERSISTED_VERSIONS),
        });

        set((state) => ({
          configs: {
            ...state.configs,
            [key]: nextConfig,
          },
        }));

        await persistPageConfigToApi(pageId, nextConfig);
        return nextVersion;
      },
    }),
    {
      name: 'osionos:page-configurations',
      storage: noticingJsonStorage<PageConfigStore>('Page settings', writeSheddingVersions),
    },
  ),
);
