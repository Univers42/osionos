// The app's "show this file in the Explorer view" (EDITOR_REVEAL): the key is resolved here, in the
// frame that wrote it, and handed to whatever shows a root's file. Each request is a new object, so the
// same file asked twice is revealed twice.
import React from "react";

import { fileForKey } from "./fileKeys";

export type RevealRequest = { key: string; n: number };

export function useRevealRequest(request: RevealRequest | null, show: (root: string, rel: string) => void): void {
  const latest = React.useRef(show);
  React.useEffect(() => { latest.current = show; });
  React.useEffect(() => {
    const file = request ? fileForKey(request.key) : null;
    if (file) latest.current(file.root, file.rel);
  }, [request]);
}
