/**
 * "Photo by X on Unsplash" (H3 HC16), drawn in the corner of the surface the photo covers.
 * Portalled into #osio-main, which the phone shell mounts after this host, hence the wait.
 */

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import type { UnsplashCredit } from "@/shared/lib/background/background";

import { unsplashCreditLinks } from "../model/unsplashBackground";

function useMainElement(): HTMLElement | null {
  const [main, setMain] = useState<HTMLElement | null>(() => document.getElementById("osio-main"));
  useEffect(() => {
    if (main?.isConnected) return;
    const find = () => {
      const found = document.getElementById("osio-main");
      if (found) setMain(found);
      return found;
    };
    if (find()) return;
    const observer = new MutationObserver(() => { if (find()) observer.disconnect(); });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [main]);
  return main;
}

const LINK = "underline decoration-[var(--osio-fg-subtle)] underline-offset-2 hover:text-[var(--osio-fg-default)]";

export function BackgroundCredit({ credit }: { readonly credit: UnsplashCredit | null }) {
  const main = useMainElement();
  if (!credit || !main) return null;
  const links = unsplashCreditLinks(credit);
  return createPortal(
    <p
      data-testid="background-credit"
      className="pointer-events-auto absolute bottom-2 right-3 z-10 m-0 rounded-md bg-[var(--osio-bgx-veil)] px-2 py-1 text-2xs text-[var(--osio-fg-muted)]"
    >
      Photo by{" "}
      <a className={LINK} href={links.author} target="_blank" rel="noopener noreferrer">{credit.name}</a>
      {" "}on{" "}
      <a className={LINK} href={links.unsplash} target="_blank" rel="noopener noreferrer">Unsplash</a>
    </p>,
    main,
  );
}
