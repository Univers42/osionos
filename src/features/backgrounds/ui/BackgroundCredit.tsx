/**
 * "Photo by X on Unsplash" (H3 HC16), drawn in the corner of the page surface the photo
 * covers; the caller renders it inside that (positioned) surface.
 */

import type { UnsplashCredit } from "@/shared/lib/background/background";

import { unsplashCreditLinks } from "../model/unsplashBackground";

const LINK = "underline decoration-[var(--osio-fg-subtle)] underline-offset-2 hover:text-[var(--osio-fg-default)]";

export function BackgroundCredit({ credit }: { readonly credit: UnsplashCredit | null }) {
  if (!credit) return null;
  const links = unsplashCreditLinks(credit);
  return (
    <p
      data-testid="background-credit"
      className="pointer-events-auto absolute bottom-2 right-3 z-10 m-0 rounded-md bg-[var(--osio-bgx-sheet)] px-2 py-1 text-2xs text-[var(--osio-fg-muted)]"
    >
      Photo by{" "}
      <a className={LINK} href={links.author} target="_blank" rel="noopener noreferrer">{credit.name}</a>
      {" "}on{" "}
      <a className={LINK} href={links.unsplash} target="_blank" rel="noopener noreferrer">Unsplash</a>
    </p>
  );
}
