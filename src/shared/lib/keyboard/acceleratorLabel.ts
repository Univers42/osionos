/**
 * A menu accelerator written once ("Ctrl+Shift+Z", "⌘K"), shown the way the reader's keyboard
 * says it: ⌘⇧Z on a Mac, Ctrl+Shift+Z elsewhere. The key handlers already accept either
 * modifier (metaKey || ctrlKey); only the label was wrong on the other platform.
 */
const MAC_SYMBOLS: Record<string, string> = { Ctrl: "⌘", Cmd: "⌘", Shift: "⇧", Alt: "⌥" };
const PC_WORDS: Record<string, string> = { "⌘": "Ctrl+", "⇧": "Shift+", "⌥": "Alt+" };

export function acceleratorLabel(accelerator: string, isMac: boolean): string {
  if (isMac) return accelerator.replace(/\b(Ctrl|Cmd|Shift|Alt)\+/g, (_, mod: string) => MAC_SYMBOLS[mod]);
  return accelerator.replace(/[⌘⇧⌥]/g, (symbol) => PC_WORDS[symbol]);
}
