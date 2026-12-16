/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appMeta.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { PageEntry } from "@/entities/page";

import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";
import { APP_WIDGET_LIMITS } from "../../../../scripts/bridge-app-widget-rules.mjs";

import { healthPathOf, readEndpoints, type AppEndpoint } from "./appEndpoints";

/** Fixed ids of the shared, system-owned global marketplace (must match the seed). */
export const MARKETPLACE_WORKSPACE_ID = "5a4b1c2d-1111-4111-8111-000000000001";
export const MARKETPLACE_DATABASE_ID = "5a4b1c2d-2222-4222-8222-000000000002";

/** App-record property keys — the single source of truth shared by header, cards, rail and seed. */
export const APP_KEYS = {
  company: "company",
  verified: "verified",
  website: "website",
  description: "shortDescription",
  downloads: "downloads",
  stars: "stars",
  ratingsCount: "ratingsCount",
  version: "version",
  identifier: "identifier",
  publishedAt: "publishedAt",
  appUpdatedAt: "appUpdatedAt",
  categories: "categories",
  resources: "resources",
  preRelease: "preRelease",
  published: "published",
  launchKind: "launchKind",
  launchUrl: "launchUrl",
  custom: "custom",
  localOnly: "localOnly",
  endpoints: "endpoints",
  surfaces: "surfaces",
} as const;

export type AppLaunchKind = "embed" | "external" | "panel";

export interface AppMeta {
  identifier: string;
  company: string;
  verified: boolean;
  website: string;
  description: string;
  downloads: number;
  stars: number;
  ratingsCount: number;
  version: string;
  publishedAt: string;
  categories: string[];
  resources: string[];
  preRelease: boolean;
  published: boolean;
  launchKind: AppLaunchKind;
  launchUrl: string;
  /** A user-added Link app (groot ADR 0087 U1): private, never published. */
  custom: boolean;
  // Only this device's own main writes the key; the bridge strips it, and a web build never honours it (AO15).
  localOnly: boolean;
  /** Ordered addresses of the app (AO14): a v1 record reads as one primary endpoint. */
  endpoints: AppEndpoint[];
  surfaces: { window: boolean; widget: { path: string; w: number; h: number } | null };
}

function isTileSize(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= APP_WIDGET_LIMITS.span;
}

function readWidget(raw: unknown): { path: string; w: number; h: number } | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { path, w, h } = raw as { path?: unknown; w?: unknown; h?: unknown };
  const widgetPath = healthPathOf(path);
  if (widgetPath === null || !isTileSize(w) || !isTileSize(h)) return null;
  return { path: widgetPath, w, h };
}

function readSurfaces(raw: unknown): AppMeta["surfaces"] {
  const surfaces = typeof raw === "object" && raw !== null ? (raw as { window?: unknown; widget?: unknown }) : {};
  return { window: surfaces.window !== false, widget: readWidget(surfaces.widget) };
}

/** Read the typed app manifest off a record's loose properties (the only place keys are read). */
export function readAppMeta(page: PageEntry): AppMeta {
  const p = (k: string) => page.properties?.find((x) => x.key === k)?.value;
  const s = (v: unknown, fb = "") => (typeof v === "string" ? v : v == null ? fb : String(v));
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : typeof v === "string" && v ? [v] : []);
  const localOnly = IS_LOCAL_FILES_EDITION && p(APP_KEYS.localOnly) === true;
  return {
    identifier: s(p(APP_KEYS.identifier)),
    company: s(p(APP_KEYS.company)),
    verified: p(APP_KEYS.verified) === true,
    website: s(p(APP_KEYS.website)),
    description: s(p(APP_KEYS.description)),
    downloads: Number(p(APP_KEYS.downloads)) || 0,
    stars: Number(p(APP_KEYS.stars)) || 0,
    ratingsCount: Number(p(APP_KEYS.ratingsCount)) || 0,
    version: s(p(APP_KEYS.version)),
    publishedAt: s(p(APP_KEYS.publishedAt)),
    categories: list(p(APP_KEYS.categories)),
    resources: list(p(APP_KEYS.resources)),
    preRelease: p(APP_KEYS.preRelease) === true,
    published: p(APP_KEYS.published) === true,
    launchKind: s(p(APP_KEYS.launchKind), "embed") as AppLaunchKind,
    launchUrl: s(p(APP_KEYS.launchUrl)),
    custom: p(APP_KEYS.custom) === true,
    localOnly,
    endpoints: readEndpoints(p(APP_KEYS.endpoints), s(p(APP_KEYS.launchUrl)), localOnly ? { allowLocal: true } : undefined),
    surfaces: readSurfaces(p(APP_KEYS.surfaces)),
  };
}
