// Where a file tab's file is now. The tab's key never changes; its meaning does when the tree
// moves or renames the file (LF68, machines-writes MW19), and every file frame is told on its channel.
import React from "react";

import { FILES_MOVED, fileForKey, type DiskFile } from "./fileKeys";

export function usePlace(fileKey: string | null, peers: BroadcastChannel): DiskFile | null {
  const [held, setHeld] = React.useState(() => ({ key: fileKey, file: fileKey ? fileForKey(fileKey) : null }));
  // Adjusting state while rendering: another key is another file, read before the first paint.
  if (held.key !== fileKey) setHeld({ key: fileKey, file: fileKey ? fileForKey(fileKey) : null });
  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== FILES_MOVED) return;
      setHeld((now) => {
        const next = now.key ? fileForKey(now.key) : null;
        return next?.root === now.file?.root && next?.rel === now.file?.rel ? now : { key: now.key, file: next };
      });
    };
    peers.addEventListener("message", onMessage);
    return () => peers.removeEventListener("message", onMessage);
  }, [peers]);
  return held.key === fileKey ? held.file : null;
}
