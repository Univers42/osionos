/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   foreignFrame.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Someone else's page inside this app's page: the one name its frame carries, and what the page
 * does differently when it runs in the desktop app.
 *
 * In the desktop app the page shares a session with this machine's own services. The desktop
 * keeps a frame off this machine and the owner's network only when the frame was created with
 * this name (`WIDGET_FRAME_NAME`, apps/osionos-electron/desktop-widget-frames.js in the asap
 * repo; the two values are held equal by a test there, ruling apps-os AO83). A frame of someone
 * else's page without it is not filtered at all.
 */

import { isPrivateHostAsWritten } from "../../../../scripts/bridge-custom-app-rules.mjs";

export const FOREIGN_FRAME_NAME = "osio-widget";

/** What the place this page runs in does about someone else's pages. */
export interface ForeignPageHost {
  /** False where no page of someone else's is framed at all. */
  framesForeignPages: boolean;
  /** True where a URL on this machine or the owner's network is never framed or loaded for a page of someone else's. */
  holdsPrivateUrls: boolean;
}

interface DesktopScope { osionosDesktop?: { widgetFrames?: unknown } }

/**
 * A browser frames what it is given and applies its own local-network rules. The desktop app
 * frames someone else's page only when it says it filters what such a frame may reach (AO60,
 * AO93: an edition with web security off says nothing and frames none), and there a private
 * address is held back before it is asked for (AO87).
 */
export function foreignPageHost(scope: DesktopScope = globalThis as never): ForeignPageHost {
  const desktop = scope.osionosDesktop;
  return { framesForeignPages: desktop === undefined || desktop.widgetFrames === true, holdsPrivateUrls: desktop !== undefined };
}

/**
 * True for a URL whose host, as written, is this machine, the owner's network or a tailnet, and
 * for anything that is not an http(s) URL at all.
 *
 * Caveat: the literal host only (see `isPrivateHostAsWritten`). A public name that resolves to a
 * private address reads as public; the desktop judges the resolved address for a named frame's
 * requests, nothing does for an image or a media file the page itself loads.
 */
export function isPrivateUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (parsed.protocol !== "http:" && parsed.protocol !== "https:") || isPrivateHostAsWritten(parsed.hostname);
  } catch {
    return true;
  }
}

/** `url` as it may be loaded here for a page of someone else's: "" where it is held back. */
export function heldUrl(url: string, host: ForeignPageHost): string {
  return url !== "" && host.holdsPrivateUrls && isPrivateUrl(url) ? "" : url;
}

/**
 * The same rules for a kit that draws its own embeds and file previews (the database kit's
 * `foreignUrls` adapter, AO89, AO90): the name its frames are born with, none where no page of
 * someone else's is framed, and whether a picture, a video or a sound may be asked for. A URL
 * that is not http(s) (a file held inline as `data:`) is the record's own content and loads.
 */
export function foreignUrlRules(host: ForeignPageHost = foreignPageHost()): { frameName: string | null; mayLoad: (url: string) => boolean } {
  return {
    frameName: host.framesForeignPages ? FOREIGN_FRAME_NAME : null,
    mayLoad: (url) => !/^https?:/i.test(url.trim()) || heldUrl(url.trim(), host) !== "",
  };
}
