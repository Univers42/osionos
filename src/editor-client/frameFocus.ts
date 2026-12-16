// The app handed focus back to this frame (EDITOR_FOCUS, asap #284): whatever the frame shows takes
// it, or typing and arrow keys go nowhere. A file's editor takes it through the reveal slot, caret
// kept; a folder tree gives it to its current row (the one roving tabindex keeps at 0).
import { requestFocus } from "./fileReveal";

const TREE_ROW = '[role="tree"] [tabindex="0"]';

type FocusScope = Pick<Document, "activeElement" | "body" | "querySelector">;

export function focusShownView(scope: FocusScope = document): void {
  requestFocus();
  const active = scope.activeElement;
  if (active && active !== scope.body) return;
  scope.querySelector<HTMLElement>(TREE_ROW)?.focus({ preventScroll: true });
}
