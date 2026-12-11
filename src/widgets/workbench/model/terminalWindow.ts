// ASAP Local's terminal is a window of its own that only the desktop's main process opens (groot
// ADR 0096). This asks for it. WHY one function with two callers: the ruling allows the request
// only from a click the owner made, on the Terminal menu or the dock (TO6); a test counts the callers.
type TerminalBridge = { openTerminal?: () => void };

/** True when the desktop was asked to open its terminal window; false where there is no such window. */
export function openTerminalWindow(): boolean {
  const bridge = (globalThis as { osionosDesktop?: TerminalBridge }).osionosDesktop;
  if (!bridge?.openTerminal) return false;
  bridge.openTerminal();
  return true;
}
