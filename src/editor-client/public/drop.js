// When the next stray pointer event may be reported (see stray below); 0 after a drag enters.
let quietUntil = 0;

function accept(event) {
  if (!event.dataTransfer?.types.includes("application/x-osio-workspace-path")) return false;
  event.preventDefault();
  // Chromium delivers no drop when the answer is not one of the source's allowed effects (measured:
  // a move-only row answered with "copy" gets dragovers and never a drop).
  const allowed = event.dataTransfer.effectAllowed.toLowerCase();
  const moves = allowed.includes("move") || allowed === "all" || allowed === "uninitialized";
  event.dataTransfer.dropEffect = moves ? "move" : allowed.includes("copy") ? "copy" : "link";
  return true;
}

function report(event, type) {
  if (!event.isTrusted || !accept(event)) return;
  globalThis.parent.postMessage({ type, x: Math.round(event.clientX), y: Math.round(event.clientY) }, "app://osionos");
}

globalThis.addEventListener("dragenter", (event) => {
  if (accept(event)) quietUntil = 0;
});
globalThis.addEventListener("dragover", (event) => report(event, "osionos-editor/drag-at"));
globalThis.addEventListener("drop", (event) => report(event, "osionos-editor/drag-drop"));

// The browser sends no pointer event to any document while a native drag runs. One here means the
// drag is over and this frame still catches the pointer: the page takes it back.
// Not the wheel: macOS scrolls while a drag is held, and that wheel event arrives here mid-drag
// (measured on the Mac: it cancelled 20 of 20 paced drops).
// Said once, then again only after the next drag enters or a second passes: the page answers the
// first by letting the pointer through, so more would be noise.
// Caveat: a press with no movement first is still caught once, the frame goes away on that press.
// A scroll with no movement after a drag that lost its end is caught too, until the pointer moves.
function stray(event) {
  if (!event.isTrusted || event.timeStamp < quietUntil) return;
  quietUntil = event.timeStamp + 1000;
  globalThis.parent.postMessage({ type: "osionos-editor/drag-stray" }, "app://osionos");
}
for (const name of ["pointermove", "pointerdown"]) globalThis.addEventListener(name, stray, { passive: true });
