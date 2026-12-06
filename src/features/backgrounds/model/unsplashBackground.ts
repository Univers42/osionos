/**
 * An Unsplash pick as a background (H3 HC16). The stored value keeps the author's name and
 * handle so the credit line can be drawn next to the photo wherever it shows.
 */

import { validateBackground } from "../../../../scripts/bridge-background-rules.mjs";
import type { Background, UnsplashCredit } from "@/shared/lib/background/background";
import type { UnsplashPickerAsset } from "@/shared/lib/media/unsplash";

const REFERRAL = "utm_source=osionos&utm_medium=referral";

/** The background for `asset`, or null when it cannot be one (no handle, not hotlinkable). */
export function unsplashBackground(asset: UnsplashPickerAsset): Background | null {
  if (!asset.author || !asset.authorUsername) return null;
  const candidate = {
    kind: "unsplash",
    id: asset.id.replace(/^unsplash-/, ""),
    url: asset.ref,
    credit: { name: asset.author, username: asset.authorUsername },
  };
  return validateBackground(candidate, "page").ok ? (candidate as Background) : null;
}

export function unsplashCreditLinks(credit: UnsplashCredit): { author: string; unsplash: string } {
  return {
    author: `https://unsplash.com/@${encodeURIComponent(credit.username)}?${REFERRAL}`,
    unsplash: `https://unsplash.com/?${REFERRAL}`,
  };
}
