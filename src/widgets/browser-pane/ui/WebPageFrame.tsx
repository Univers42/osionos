/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   WebPageFrame.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The plain-browser web tab: the page in a third-party iframe, sandboxed like every embed.
import React, { useEffect, useState } from "react";

import { frameAllow } from "@/shared/lib/dom/frameAllow";
import { allowForPolicy, appForbiddenOrigins, EMBED_REFERRER_POLICY, frameableEmbedUrl, THIRD_PARTY_SANDBOX } from "@/shared/lib/embed";

import { WEB_FRAME_LOAD_TIMEOUT_MS } from "../model/browserPaneView";
import { RefusedNotice } from "./BrowserStatus";

export interface WebPageFrameProps {
  url: string;
  title: string;
  onExternal: () => void;
}

/** Remount it (a `key`) to reload: a sandboxed frame's own reload is not the app's to call. */
export const WebPageFrame: React.FC<WebPageFrameProps> = ({ url, title, onExternal }) => {
  const [loaded, setLoaded] = useState(false);
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    if (loaded) return undefined;
    const timer = setTimeout(() => setRefused(true), WEB_FRAME_LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [loaded]);
  const src = frameableEmbedUrl(url, appForbiddenOrigins());
  if (src === "" || refused) return <RefusedNotice onExternal={onExternal} />;
  return (
    <iframe src={src} title={title} sandbox={THIRD_PARTY_SANDBOX} allow={frameAllow(allowForPolicy("generic"))}
      referrerPolicy={EMBED_REFERRER_POLICY} onLoad={() => setLoaded(true)} className="h-full w-full border-0 bg-[var(--osio-bg-page)]" />
  );
};
