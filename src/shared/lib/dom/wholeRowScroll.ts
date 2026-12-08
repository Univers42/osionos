// A menu's scroll region that is cut by a fixed height ends wherever the pixels
// run out, which can be halfway through a row: a half-visible "Delete" reads as a
// rendering glitch. Snapping the region's height to a row boundary makes every
// row either fully visible or fully scrolled away.

/** The largest row bottom that fits in `limit`, or `limit` when not even the first row does. */
export function snappedHeight(rowBottoms: readonly number[], limit: number): number {
  const fitting = rowBottoms.filter((bottom) => bottom <= limit);
  return fitting.length > 0 ? Math.max(...fitting) : limit;
}

const ROW = '[role="menuitem"], [role="option"]';

// Ponytail: measured when the caller re-runs it, in the element's own px (offsetTop
// needs `region` to be positioned, which makes it the rows' offsetParent). A
// density or font-size change while the menu is open keeps the old boundary:
// still a row edge, but no longer the last one that fits.
/** Ends `region` on a row edge; call again after its rows change. */
export function snapToRows(region: HTMLElement) {
  // Clearing the cap clamps scrollTop to the taller region's range, so a menu
  // that re-renders under the pointer would shift its rows between mousedown and click.
  const { scrollTop } = region;
  region.style.maxHeight = "";
  if (region.scrollHeight > region.clientHeight) {
    const bottoms = [...region.querySelectorAll<HTMLElement>(ROW)].map((row) => row.offsetTop + row.offsetHeight);
    region.style.maxHeight = `${snappedHeight(bottoms, region.clientHeight)}px`;
  }
  region.scrollTop = scrollTop;
}

// Ponytail: a 1px tolerance absorbs sub-pixel scrollTop under zoom or fractional
// DPR; a region left within 1px of an edge reads as at that edge. The cue is
// refreshed on scroll and on re-snap only, so a window resize while the menu
// stays mounted keeps the old cue until the next scroll.
/** Mirrors where `region` has more rows into `data-fade-top` / `data-fade-bottom`, which `osio-scroll-fade` paints. */
export function syncScrollCue(region: HTMLElement) {
  const hiddenBelow = region.scrollHeight - region.clientHeight - region.scrollTop;
  region.toggleAttribute("data-fade-top", region.scrollTop > 1);
  region.toggleAttribute("data-fade-bottom", hiddenBelow > 1);
}

// Caveat: same 1px tolerance and refresh points as syncScrollCue; scrollLeft is read as
// left-to-right, so an RTL strip (negative scrollLeft) shows only the end cue.
/** The inline-axis twin of `syncScrollCue`: `data-fade-start` / `data-fade-end`, painted by `osio-scroll-fade-x`. */
export function syncInlineScrollCue(region: HTMLElement) {
  const hiddenAfter = region.scrollWidth - region.clientWidth - region.scrollLeft;
  region.toggleAttribute("data-fade-start", region.scrollLeft > 1);
  region.toggleAttribute("data-fade-end", hiddenAfter > 1);
}

// Caveat: left-to-right only, like syncInlineScrollCue; an item wider than the region
// is aligned by its start edge being clipped first, so its end may stay clipped.
/**
 * Scrolls `region` alone just far enough to show `item` whole. Unlike `scrollIntoView`
 * it moves no ancestor and leaves Chrome's sequential-focus starting point alone.
 */
export function revealInline(region: HTMLElement, item: HTMLElement) {
  const bounds = region.getBoundingClientRect();
  const box = item.getBoundingClientRect();
  // Rounded outward: scrollLeft lands on whole pixels, so a 0.16px step scrolled nothing.
  if (box.left < bounds.left) region.scrollLeft -= Math.ceil(bounds.left - box.left);
  else if (box.right > bounds.right) region.scrollLeft += Math.ceil(box.right - bounds.right);
}
