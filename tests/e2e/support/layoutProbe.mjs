// Layout probe: lists what is wrong with where a panel sits, so a spec asserts `[]` and a
// failure names the defect ("overflow-bottom 9px", "detached 56px from its trigger") instead
// of a pixel diff. One probe for every panel keeps them all held to the same rules:
//  - inside the viewport, and inside the chrome (menubar, phone tab bar) when it floats;
//  - attached to its trigger: on one side, within `maxGap`, edge-aligned or overlapping;
//  - not painted over by anything else at its centre and inner corners;
//  - every ellipsised label carries a title; no text column wraps one word per line;
//  - a scroller with a hidden scrollbar shows its fade cue (data-fade-*);
//  - no tooltip stays up while its trigger's popup is open.
// Caveat: hit-testing samples the centre and the four edge midpoints 4px in (corners are
// skipped: a rounded panel does not paint them), so a cover over a corner or between
// samples is missed (under-reports). The chrome insets are read from
// --osio-float-inset-*; a layer that ignores them is caught only if it is also passed in.
// "Cramped" is a heuristic (>= 3 words, < 100px wide, > 3 lines tall) and can flag a
// deliberately narrow column. A scroller is "hidden-scrollbar" when it reserves no
// scrollbar space, which overlay-scrollbar platforms also do (over-reports there).

import { expect } from "@playwright/test";

// Runs inside the page (page.evaluate serialises it), so it may close over nothing.
function audit({ target, trigger, floating, maxGap }) {
  const TOLERANCE = 1;
  const findings = [];
  const vw = innerWidth;
  const vh = innerHeight;
  // A menu or list inside a kit popover is measured by the surface the user sees around it.
  const surface = target.closest("[data-osio-popover]") ?? target;
  const r = surface.getBoundingClientRect();
  const px = (n) => `${Math.round(n)}px`;
  if (r.width === 0 || r.height === 0) return ["not rendered"];

  if (r.left < -TOLERANCE) findings.push(`overflow-left ${px(-r.left)}`);
  if (r.top < -TOLERANCE) findings.push(`overflow-top ${px(-r.top)}`);
  if (r.right > vw + TOLERANCE) findings.push(`overflow-right ${px(r.right - vw)}`);
  if (r.bottom > vh + TOLERANCE) findings.push(`overflow-bottom ${px(r.bottom - vh)}`);

  if (floating) {
    const root = getComputedStyle(document.documentElement);
    const inset = (edge) => parseFloat(root.getPropertyValue(`--osio-float-inset-${edge}`)) || 0;
    const top = inset("top");
    const bottom = vh - inset("bottom");
    // Only chrome that exists can be covered; past the viewport is already overflow-*.
    if (top > 0 && r.top < top - TOLERANCE) findings.push(`covers chrome-top ${px(Math.min(top, r.bottom) - Math.max(r.top, 0))}`);
    if (bottom < vh && r.bottom > bottom + TOLERANCE) findings.push(`covers chrome-bottom ${px(Math.min(r.bottom, vh) - Math.max(bottom, r.top))}`);
  }

  if (trigger) {
    const t = trigger.getBoundingClientRect();
    const overlapX = r.left < t.right && r.right > t.left;
    const overlapY = r.top < t.bottom && r.bottom > t.top;
    const gaps = [
      overlapX && r.top - t.bottom,
      overlapX && t.top - r.bottom,
      overlapY && r.left - t.right,
      overlapY && t.left - r.right,
    ].filter((gap) => gap !== false);
    const attached = gaps.some((gap) => gap >= -TOLERANCE && gap <= maxGap);
    if (!attached) {
      const centre = (a, b) => Math.hypot((a.left + a.right - b.left - b.right) / 2, (a.top + a.bottom - b.top - b.bottom) / 2);
      findings.push(`detached from its trigger (centres ${px(centre(r, t))} apart, gaps ${gaps.map(px).join("/") || "none on any side"})`);
    }
  }

  // pointer-events: none layers (the beta banner, toasts' shadows) still cover pixels.
  const unblock = document.createElement("style");
  unblock.textContent = "*{pointer-events:auto!important}";
  document.head.append(unblock);
  const cx = Math.min(Math.max((r.left + r.right) / 2, 0), vw - 1);
  const cy = Math.min(Math.max((r.top + r.bottom) / 2, 0), vh - 1);
  const points = [[cx, cy], [cx, Math.max(r.top + 4, 0)], [cx, Math.min(r.bottom - 4, vh - 1)], [Math.max(r.left + 4, 0), cy], [Math.min(r.right - 4, vw - 1), cy]];
  const covers = new Set();
  for (const [x, y] of points) {
    const hit = document.elementFromPoint(x, y);
    if (!hit || surface.contains(hit) || hit.contains(surface)) continue;
    const label = hit.getAttribute("aria-label") || hit.getAttribute("data-testid") || hit.textContent.trim().slice(0, 24);
    covers.add(`${hit.tagName.toLowerCase()}${label ? ` "${label}"` : ""}`);
  }
  unblock.remove();
  for (const cover of covers) findings.push(`covered by ${cover}`);

  for (const el of target.querySelectorAll("*")) {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") continue;
    const text = el.textContent.trim();
    if (style.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + TOLERANCE && !el.closest("[title]")) {
      findings.push(`truncated without title "${text.slice(0, 24)}"`);
    }
    const ownText = [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim());
    const box = el.getBoundingClientRect();
    const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
    if (ownText && text.split(/\s+/).length >= 3 && box.width < 100 && box.height > 3 * line) {
      findings.push(`cramped ${px(box.width)} column "${text.slice(0, 24)}"`);
    }
    const scrolls = /auto|scroll/.test(style.overflowX) && el.scrollWidth > el.clientWidth + TOLERANCE;
    const noScrollbar = el.offsetHeight - el.clientHeight - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth) < TOLERANCE;
    if (scrolls && noScrollbar && !el.hasAttribute("data-fade-start") && !el.hasAttribute("data-fade-end")) {
      findings.push(`hidden overflow without a cue (${px(el.scrollWidth - el.clientWidth)} out of sight)`);
    }
  }

  const tip = [...document.querySelectorAll('[role="tooltip"]')].find((el) => el.getBoundingClientRect().width > 0);
  if (tip && document.querySelector('[aria-expanded="true"]')) findings.push(`tooltip "${tip.textContent.trim()}" over an open popup`);
  return findings;
}

/** Resolves once every finite animation on the page has ended, so a measurement reads the
 *  resting layout: an opening sheet or menu is mid-transform for ~200 ms, and a phone settings
 *  detail slides in from translateX(24px). Infinite ones (spinners) are skipped.
 *  Polls the page's state each frame rather than awaiting each `finished` promise: in 3 of 120
 *  launcher LC10 runs those promises never settled although getAnimations() was already empty,
 *  hanging the test until its timeout (why they did not settle was not isolated). */
export function untilAnimationsSettle(page) {
  return page.waitForFunction(() =>
    document
      .getAnimations()
      .every((animation) => animation.playState === "finished" || animation.effect?.getComputedTiming().endTime === Infinity),
  );
}

/** What is wrong with where `target` sits; `[]` when nothing is. `floating` panels must also
 *  clear the chrome insets; `trigger` (a locator) is the control it must stay attached to. */
export async function probeLayout(page, target, { trigger, floating = true, maxGap = 8 } = {}) {
  await expect(target).toBeVisible();
  await untilAnimationsSettle(page);
  const targetHandle = await target.elementHandle();
  const triggerHandle = trigger ? await trigger.elementHandle() : null;
  return page.evaluate(audit, { target: targetHandle, trigger: triggerHandle, floating, maxGap });
}

/** Asserts a clean probe, naming the panel so a failure says which one moved. */
export async function expectLayoutClean(page, name, target, options) {
  expect(await probeLayout(page, target, options), name).toEqual([]);
}

// Runs inside the page. Walks columns 16px apart over the top phone page at every pixel row and names
// what the hit-test finds there that belongs to a layer beneath it (the tab view or an earlier
// page). The kept-alive tab view is inert, which also removes it from hit-testing, so inert is
// lifted for the walk and restored before returning; nothing repaints in between.
// Caveat: a hit-test sees only hittable boxes, so an underlay element with pointer-events:none
// (or one narrower than 16px between two columns) is missed (under-reports). Overlays outside <main>, such as
// the chat bubble, are not underlays and are never reported.
function underlayAudit() {
  const pages = document.querySelectorAll('[data-testid="phone-page"]');
  const top = pages[pages.length - 1];
  const main = top?.closest("main");
  if (!main) return ["no phone page open"];
  const lifted = [...main.querySelectorAll("[inert]")];
  lifted.forEach((el) => { el.inert = false; });
  const r = top.getBoundingClientRect();
  const found = new Map();
  for (let x = r.left + 4; x < r.right; x += 16) {
    for (let y = Math.ceil(r.top); y < r.bottom; y += 1) {
      const hit = document.elementFromPoint(x, y);
      if (!hit || top.contains(hit) || !main.contains(hit) || found.has(hit)) continue;
      found.set(hit, `${hit.tagName.toLowerCase()}.${(hit.getAttribute("class") ?? "").split(" ").slice(0, 4).join(".")} at ${Math.round(x)},${y}`);
    }
  }
  lifted.forEach((el) => { el.inert = true; });
  return [...found.values()];
}

/** What of the layers beneath the top phone page paints through it; `[]` when nothing does. */
export async function probePhoneUnderlay(page) {
  await untilAnimationsSettle(page);
  return page.evaluate(underlayAudit);
}

