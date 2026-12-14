import React from "react";

import type { LocalPtyApi } from "@/features/ide/model/localPty";
import { handOffTerminalPort, refusePtyPort, type PortOffer, type PtyPortRouter } from "@/features/ide/model/ptyPortRouter";
import { APP_ORIGIN, TERMINAL_ORIGIN } from "@/features/ide/model/terminalPort";
import { TERMINAL_THEME_MESSAGE } from "@/features/machines/model/terminalFrame";
import { dockColors, dockTheme } from "./dockColors";
import { watchAppearance } from "./watchAppearance";

/** The terminal page, on its own origin so it runs in its own renderer process (groot ADR 0039). */
export const TERMINAL_PAGE_SRC = "app://terminal/index.html";

/** VS Code's own terminal on shells on this computer, in the desktop app's dock. The page gets a
 *  shell only through the control port handed to this frame (A1), and each shell's port only through
 *  this panel's router (T1). Unmounting, or the frame loading again, kills the shells it had. */
// The page paints in the app's whole code theme, not only the four colours the handoff carries.
function sendTheme(frame: HTMLIFrameElement): void {
  const theme = dockTheme(frame);
  if (theme) frame.contentWindow?.postMessage({ type: TERMINAL_THEME_MESSAGE, theme }, TERMINAL_ORIGIN);
}

export const LocalVsCodeTerminal: React.FC<{ api: LocalPtyApi }> = ({ api }) => {
  const router = React.useRef<PtyPortRouter | null>(null);
  const frameRef = React.useRef<HTMLIFrameElement>(null);

  // Each load is a fresh page, so the previous one's shells end. The frame is cross-origin: the
  // handoff's targetOrigin, not a read of its location, keeps the port from any other document.
  const handOff = (event: React.SyntheticEvent<HTMLIFrameElement>) => {
    const frame = event.currentTarget;
    // WHY before the handoff: postMessage keeps order, so the first workbench starts in the theme.
    sendTheme(frame);
    router.current?.stop();
    router.current = frame.contentWindow ? handOffTerminalPort(frame.contentWindow, api, dockColors(frame), window) : null;
  };

  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== APP_ORIGIN) return;
      const offer = event as unknown as PortOffer;
      if (router.current) router.current.offer(offer);
      else refusePtyPort(offer);
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      router.current?.stop();
      router.current = null;
    };
  }, [api]);

  // A theme picked in Settings repaints a running terminal; its shells keep running.
  React.useEffect(() => {
    const frame = frameRef.current;
    return frame ? watchAppearance(frame, () => sendTheme(frame)) : undefined;
  }, []);

  return (
    <div className="relative min-h-0 flex-1" data-osio-terminal>
      <iframe
        ref={frameRef}
        src={TERMINAL_PAGE_SRC}
        title="Terminal"
        allow="clipboard-read; clipboard-write"
        onLoad={handOff}
        className="absolute inset-0 h-full w-full border-0 bg-[var(--osio-code-bg)]"
      />
    </div>
  );
};
