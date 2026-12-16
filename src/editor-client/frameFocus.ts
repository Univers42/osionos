// The app handed focus back to this frame (EDITOR_FOCUS, asap #284): whatever the frame shows takes
// it, or typing and arrow keys go nowhere. A file's editor takes it through the reveal slot, caret
// kept; a folder tree gives it to its current row (the one roving tabindex keeps at 0).
import { dropFocusAsk, requestFocus } from "./fileReveal";

const TREE_ROW = '[role="tree"] [tabindex="0"]';

type FocusScope = Pick<Document, "activeElement" | "body" | "querySelector">;

export function focusShownView(scope: FocusScope = document): void {
  requestFocus();
  const active = scope.activeElement;
  if (active && active !== scope.body) return;
  scope.querySelector<HTMLElement>(TREE_ROW)?.focus({ preventScroll: true });
}

// Caveat: covers focus arriving with nothing focused inside. A frame refocused while one of its own
// buttons holds focus keeps it there until the app's EDITOR_FOCUS, one animation frame later.
/**
 * The frame was given focus from outside (Escape in the menubar, a dialog closing, the window coming
 * back) and nothing inside holds it: the shown view takes it in the same task. The app's EDITOR_FOCUS
 * arrives a frame later, and a key typed before then was lost (0.6.86 T8: Escape, then a key 7 ms
 * later, on Linux and the Mac).
 */
export function focusOnArrival(target: Pick<Window, "addEventListener" | "removeEventListener"> = window, scope: FocusScope = document): () => void {
  const onFocus = () => {
    if (!scope.activeElement || scope.activeElement === scope.body) focusShownView(scope);
  };
  target.addEventListener("focus", onFocus);
  target.addEventListener("blur", dropFocusAsk);
  return () => {
    target.removeEventListener("focus", onFocus);
    target.removeEventListener("blur", dropFocusAsk);
  };
}
