import React, { useEffect, useRef, useState } from "react";

import type { BoardHandle, BoardTheme } from "@hydrawn/board";

import { watchAppearance } from "@/features/ide/ui/watchAppearance";

import { paintBoardHost } from "../lib/paintBoardHost";

const themeOf = (): BoardTheme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

interface Props {
  slug: string;
  title: string;
  /** The workspace that keeps the board (ASAP Local); absent where boards belong to the account. */
  workspaceId?: string;
}

/** The board drawn in this page (`osio.whiteboard.inprocess`), in place of the frame: an open
 *  shadow root keeps hydrawn's stylesheet and osionos' apart, and the library loads on first
 *  mount, so a page with no whiteboard never fetches it. It wears the app's theme: the palette
 *  is put on the host as `--hydrawn-*` properties before the board mounts and again whenever
 *  the app's appearance changes (the chrome follows by CSS, the canvas when told). */
export const InProcessBoard: React.FC<Props> = ({ slug, title, workspaceId }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  // Read at the first save, which creates the board: a rename while it is open does not remount.
  const titleRef = useRef(title);
  titleRef.current = title;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Open: the board reads the node an event started on, which a closed root hides.
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    let board: BoardHandle | null = null;
    let gone = false;
    let unwatch = (): void => undefined;
    paintBoardHost(host);
    void import("../model/inProcessBoard")
      .then(async ({ mountInProcessBoard }) => {
        if (gone) return;
        const mounted = await mountInProcessBoard(shadow, { slug, title: () => titleRef.current, theme: themeOf(), workspaceId });
        if (gone) {
          void mounted.destroy();
          return;
        }
        board = mounted;
        unwatch = watchAppearance(host, () => {
          paintBoardHost(host);
          mounted.setTheme(themeOf());
          mounted.refreshTheme();
        });
      })
      .catch(() => {
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      unwatch();
      void board?.destroy();
    };
  }, [slug, workspaceId]);

  if (failed) {
    return (
      <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-[var(--osio-fg-subtle)]">
        The whiteboard could not load.
      </div>
    );
  }
  return <div ref={hostRef} data-testid="whiteboard-inprocess" className="relative min-h-0 flex-1" />;
};
