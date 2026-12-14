/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   quicklinks.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Quicklinks (H5, ruling HC42): a URL template with `{query}`. The query is
// percent-encoded before it lands in the URL, and the result opens only when the
// URL parser reads an http(s) scheme, so no template or query reaches a
// javascript:, data: or vbscript: URL. There is no bridge redirect route. On the
// desktop the http(s) URL opens in a web tab instead (ADR 0110 D5).
import { normalizeBrowserUrl } from "@/shared/lib/webTab";

const PLACEHOLDER = /\{query\}/g;
const SAFE_PROTOCOLS = new Set(["http:", "https:"]);

/** The URL to open for `query`, or null when the result is not an http(s) URL. */
export function quicklinkUrl(template: string, query: string): string | null {
  const filled = template.replace(PLACEHOLDER, () => encodeURIComponent(query));
  let url: URL;
  try {
    url = new URL(filled);
  } catch {
    return null;
  }
  return SAFE_PROTOCOLS.has(url.protocol) ? url.href : null;
}

export function isQuicklinkTemplate(template: string): boolean {
  return quicklinkUrl(template, "q") !== null;
}

type Opener = (url: string, target: string, features: string) => unknown;

export function openQuicklink(url: string, open: Opener = (...args) => window.open(...args)): void {
  open(url, "_blank", "noopener,noreferrer");
}

export interface QuicklinkTarget {
  mode: "desktop" | "web";
  webTab: (url: string) => void;
  open: Opener;
}

/** Opens `url` where `target` says; false when the desktop web tab refuses it (userinfo, or a
 *  URL past its length cap), which would otherwise open an empty web tab. */
export function openQuicklinkIn(url: string, target: QuicklinkTarget): boolean {
  if (target.mode === "web") {
    openQuicklink(url, target.open);
    return true;
  }
  const address = normalizeBrowserUrl(url);
  if (address) target.webTab(address);
  return address !== null;
}
