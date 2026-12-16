import type { PageEntry } from "@/entities/page";

import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";
import { normalizeAppAddress } from "../../../../scripts/bridge-custom-app-rules.mjs";
import { readAppMeta } from "./appMeta";

export { normalizeAppAddress };

/** The body POST /api/marketplace/apps takes for a custom Link app. */
export interface CustomAppBody {
  title: string;
  custom: true;
  launchUrl: string;
}

export type CustomAppDraft =
  | { ok: true; body: CustomAppBody; displayHost: string; isPrivate: boolean }
  | { ok: false; field: "name" | "address"; message: string };

/** The Add app sheet's check before it posts: the bridge runs the same address rule again (RL3). */
export function customAppDraft(name: string, address: string): CustomAppDraft {
  const title = name.trim();
  if (!title) return { ok: false, field: "name", message: "Give the app a name." };
  const checked = normalizeAppAddress(address, IS_LOCAL_FILES_EDITION ? { allowLocal: true } : undefined);
  if (!checked.ok) return { ok: false, field: "address", message: checked.message };
  return { ok: true, body: { title, custom: true, launchUrl: checked.url }, displayHost: checked.displayHost, isPrivate: checked.isPrivate };
}

/** Where a custom app's row links to, or null when it is not custom or its address no longer passes. */
export function customAppLink(app: PageEntry): { href: string; displayHost: string; isPrivate: boolean } | null {
  const meta = readAppMeta(app);
  if (!meta.custom) return null;
  const checked = normalizeAppAddress(meta.launchUrl, meta.localOnly ? { allowLocal: true } : undefined);
  return checked.ok ? { href: checked.url, displayHost: checked.displayHost, isPrivate: checked.isPrivate } : null;
}
