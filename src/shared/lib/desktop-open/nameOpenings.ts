/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   nameOpenings.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// On the desktop, a request to open a window does not say which frame of the page made it. A
// page of someone else's framed inside the app could so open this machine's IDE page as a
// window, or send a private address to the system browser, exactly as the app does. The app's
// own page therefore names each URL just before it opens it, and the desktop gives those two
// things to a named URL only (ruling apps-os AO69, AO72; desktop-navigation-guards.js).
// In a browser, and on a desktop that predates the rule, there is no one to tell: nothing is done.
// Caveat: a link opened by code that neither calls open() on this window nor is an <a> the
// owner clicks (a form with a target, a link clicked inside a shadow tree's closed mode) is not
// named. A public address still opens; a private one does not, and nothing says why.

export interface OpeningScope {
  osionosDesktop?: { willOpen?: (url: string) => boolean };
}

type Opener = (url?: string | URL, target?: string, features?: string) => WindowProxy | null;

export interface OpeningPage {
  open: Opener;
  location: { href: string };
  document: Pick<Document, "addEventListener" | "removeEventListener">;
}

const NAMED_PROTOCOLS = new Set(["http:", "https:"]);

/** The address as the desktop will receive it, or null when it is not one to name. */
export function openingAddress(url: unknown, base: string): string | null {
  if (typeof url !== "string" && !(url instanceof URL)) return null;
  try {
    const resolved = new URL(url, base);
    return NAMED_PROTOCOLS.has(resolved.protocol) ? resolved.href : null;
  } catch {
    return null;
  }
}

/**
 * Names, from now on, every window this page opens and every outside link its owner clicks.
 * Returns what undoes it. Does nothing where no desktop asks for the word.
 */
export function nameOpenings(page: OpeningPage = globalThis as never, scope: OpeningScope = globalThis as never): () => void {
  const tell = scope.osionosDesktop?.willOpen;
  if (typeof tell !== "function") return () => undefined;
  const name = (url: unknown) => {
    const address = openingAddress(url, page.location.href);
    if (address === null) return;
    try {
      tell(address);
    } catch {
      // The link then opens as an unnamed one would: the owner loses a private address, never more.
    }
  };
  const open = page.open;
  page.open = function namedOpen(this: unknown, url, target, features) {
    name(url);
    return open.call(this, url, target, features);
  };
  const onClick = (event: Event) => {
    const target = event.target as { closest?: (selector: string) => { href?: unknown } | null } | null;
    const link = typeof target?.closest === "function" ? target.closest("a[href]") : null;
    if (link) name(link.href);
  };
  page.document.addEventListener("click", onClick, true);
  page.document.addEventListener("auxclick", onClick, true);
  return () => {
    page.open = open;
    page.document.removeEventListener("click", onClick, true);
    page.document.removeEventListener("auxclick", onClick, true);
  };
}
