// The Explorer's vertical stack, as in VS Code: each source is a section with a header that folds
// it and a sash that shares the height with its neighbour. Folding a section hides its tree and
// nothing else, so a file opened from it stays open. It takes data and callbacks and reads no
// store, because the same stack runs in the app and on the node's own page.
import { ChevronDown, ChevronRight } from "lucide-react";
import React from "react";
import { EXPLORER_TOOLBAR_HEIGHT_PX } from "./ExplorerToolbar";
import { EXPLORER_ROW_HEIGHT_PX } from "./WorkspaceExplorerRow";

export type ExplorerStackSection = {
  id: string;
  title: string;
  icon: React.ReactNode;
  /** Muted text after the title, such as where a folder lives. */
  detail?: string;
  /** After the detail, inside the header button: a state the section's body depends on. */
  status?: React.ReactNode;
  /** Sits at the right of the header, outside its button. Shown on hover and on focus. */
  actions?: React.ReactNode;
  collapsed: boolean;
  /** This section's share of the height it divides with the other open sections. */
  weight: number;
  /** The open height it never shrinks below; a tree section's when unset. */
  minHeight?: number;
  children: React.ReactNode;
  /** The header's right-click (and Shift+F10 on its toggle). `returnTo` gets focus back when the menu closes. */
  onMenu?(at: { x: number; y: number }, returnTo: HTMLElement): void;
};

export const SECTION_HEADER_PX = 28;
const SECTION_BORDER_PX = 1;

// An open section never shrinks below four rows of its tree: under two the tree was not usable
// (the old 7rem left 54 px under the toolbar). Below the sum of the minimums the stack scrolls.
export const TREE_SECTION_MIN_PX = SECTION_BORDER_PX + SECTION_HEADER_PX + EXPLORER_TOOLBAR_HEIGHT_PX + 4 * EXPLORER_ROW_HEIGHT_PX;
// A files frame's folder section draws no toolbar: its header carries the tree's actions.
export const FRAME_TREE_SECTION_MIN_PX = SECTION_BORDER_PX + SECTION_HEADER_PX + 4 * EXPLORER_ROW_HEIGHT_PX;
const FRAME_INSET_PX = 2;
// A section that holds a files frame wraps the frame's own stack, which has no "Add a folder" row:
// its first folder section at its minimum is all this section keeps.
// Caveat: a notice shown in the frame, or a second folder in it, does not fit; the frame's own
// stack scrolls then rather than growing this section.
export const FRAME_SECTION_MIN_PX = SECTION_BORDER_PX + SECTION_HEADER_PX + FRAME_INSET_PX + FRAME_TREE_SECTION_MIN_PX;

export function sectionStyle(section: Pick<ExplorerStackSection, "collapsed" | "weight" | "minHeight">): React.CSSProperties {
  if (section.collapsed) return { flex: "0 0 auto" };
  return { flex: `${section.weight} 1 0`, minHeight: section.minHeight ?? TREE_SECTION_MIN_PX };
}

// overflow-y-auto: when the open sections' minimums exceed the stack, it scrolls as a whole
// instead of spilling its sections over what follows it.
export const STACK_CLASS = "flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden";

const MIN_WEIGHT = 0.1;
const KEYBOARD_STEP = 0.05;

/** Moves `delta` of the shared weight from one section to the next, keeping both usable. */
export function shareWeight(upper: number, lower: number, delta: number): [number, number] {
  const total = upper + lower;
  const next = Math.min(total - MIN_WEIGHT, Math.max(MIN_WEIGHT, upper + delta));
  return [next, total - next];
}

// The sash lies over the top of the header below it, never over the body above: that body can be
// a files frame, which IntersectionObserver v2 reads as hidden under any overlap and so never arms
// (armGate.ts). Its line sits on the section border.
export const SASH_CLASS = "relative z-[var(--osio-z-raised)] -mb-2 h-2 shrink-0 cursor-row-resize touch-none outline-none after:absolute after:inset-x-0 after:top-0 after:h-px after:bg-transparent hover:after:bg-[var(--osio-accent)] focus-visible:after:bg-[var(--osio-accent)]";

const StackSash: React.FC<{
  label: string;
  upper: ExplorerStackSection;
  lower: ExplorerStackSection;
  onResize(upperWeight: number, lowerWeight: number): void;
}> = ({ label, upper, lower, onResize }) => {
  const total = upper.weight + lower.weight;
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const handle = event.currentTarget;
    const stack = handle.parentElement;
    const startY = event.clientY;
    const startWeight = upper.weight;
    const height = stack?.getBoundingClientRect().height || 1;
    handle.setPointerCapture(event.pointerId);
    const move = (moveEvent: PointerEvent) => {
      const delta = ((moveEvent.clientY - startY) / height) * total;
      onResize(...shareWeight(startWeight, total - startWeight, delta));
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    onResize(...shareWeight(upper.weight, lower.weight, event.key === "ArrowDown" ? KEYBOARD_STEP : -KEYBOARD_STEP));
  };
  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((upper.weight / total) * 100)}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={() => onResize(total / 2, total / 2)}
      className={SASH_CLASS}
    />
  );
};

// Shift+F10 and the menu key are the keyboard's right-click on the header's toggle.
const headerMenuKey = (section: ExplorerStackSection) => (event: React.KeyboardEvent<HTMLButtonElement>): void => {
  if (!section.onMenu || !(event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))) return;
  event.preventDefault();
  const rect = event.currentTarget.getBoundingClientRect();
  section.onMenu({ x: rect.left + 16, y: rect.bottom }, event.currentTarget);
};

const StackHeader: React.FC<{ section: ExplorerStackSection; bodyId: string; onToggle(): void }> = ({ section, bodyId, onToggle }) => {
  const Chevron = section.collapsed ? ChevronRight : ChevronDown;
  const toggleRef = React.useRef<HTMLButtonElement>(null);
  const onContextMenu = (event: React.MouseEvent): void => {
    if (!section.onMenu || !toggleRef.current) return;
    event.preventDefault();
    section.onMenu({ x: event.clientX, y: event.clientY }, toggleRef.current);
  };
  return (
    <div onContextMenu={onContextMenu} className="group/section relative flex h-7 shrink-0 items-center gap-0.5 pr-1 hover:bg-[var(--osio-bg-hover)] focus-within:bg-[var(--osio-bg-hover)]">
      <button
        ref={toggleRef}
        type="button"
        onKeyDown={headerMenuKey(section)}
        aria-expanded={!section.collapsed}
        aria-controls={bodyId}
        title={section.detail ? `${section.title} (${section.detail})` : section.title}
        onClick={onToggle}
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 pl-1.5 text-left text-xs font-medium text-[var(--osio-fg-default)] outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[var(--osio-accent)]"
      >
        <Chevron size={14} aria-hidden="true" className="shrink-0 opacity-70" />
        <span aria-hidden="true" className="flex shrink-0 items-center opacity-80">{section.icon}</span>
        {/* The name keeps its room and the path gives way first: both shrinking alike cut "disk-smoke" to "disk…". */}
        <span className="max-w-full shrink-0 truncate">{section.title}</span>
        {section.detail && <span className="min-w-0 truncate text-[var(--osio-fg-subtle)]">{section.detail}</span>}
        {section.status}
      </button>
      {/* Hidden actions keep no room, or a folder's four tree actions would cut its name at rest; sr-only
          keeps them in the accessibility tree and Tab reaches them, which reveals them. */}
      {section.actions && (
        <div className="sr-only flex shrink-0 items-center gap-0.5 group-hover/section:not-sr-only group-focus-within/section:not-sr-only [@media(hover:none)]:not-sr-only">
          {section.actions}
        </div>
      )}
    </div>
  );
};

export const ExplorerStack: React.FC<{
  sections: ExplorerStackSection[];
  onToggle(id: string): void;
  onResize(upperId: string, upperWeight: number, lowerId: string, lowerWeight: number): void;
}> = ({ sections, onToggle, onResize }) => (
  <div className={STACK_CLASS}>
    {sections.map((section, index) => {
      const bodyId = `explorer-section-${section.id}`;
      const previous = sections.slice(0, index).reverse().find((candidate) => !candidate.collapsed);
      return (
        <React.Fragment key={section.id}>
          {previous && !section.collapsed && (
            <StackSash
              label={`Resize ${previous.title} and ${section.title}`}
              upper={previous}
              lower={section}
              onResize={(upperWeight, lowerWeight) => onResize(previous.id, upperWeight, section.id, lowerWeight)}
            />
          )}
          <section
            aria-label={section.title}
            data-explorer-section={section.id}
            className="flex min-h-0 flex-col border-t border-[var(--osio-border-default)] first:border-t-0"
            style={sectionStyle(section)}
          >
            <StackHeader section={section} bodyId={bodyId} onToggle={() => onToggle(section.id)} />
            <div id={bodyId} hidden={section.collapsed} className="min-h-0 flex-1 overflow-hidden data-[open]:flex" data-open={section.collapsed ? undefined : ""}>
              {section.children}
            </div>
          </section>
        </React.Fragment>
      );
    })}
  </div>
);
