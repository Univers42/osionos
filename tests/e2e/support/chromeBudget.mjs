// Chrome budget: how many pixels of chrome stack above the first line of page content
// (the page title), band by band, so a spec can hold the total under a budget and a
// failure names the band that grew. One probe for every width keeps desktop and phone
// measured the same way.
// Caveat: "content" starts at the live page title's top edge; a page whose first line
// is a cover image or a full-page layout is measured to its title anyway (the cover
// counts as chrome). Bands are the chrome elements this file knows by selector; a new
// bar without one of these hooks still counts in `total` but lands in `pageHead`
// (the gap between the last known bar and the title), never in a named band.

import { pageTitleEditor } from "../../browser/core/app.mjs";

const BANDS = [
  ["appBar", '[data-testid="app-topbar"]'],
  ["phoneBar", '[data-testid="phone-topbar"]'],
  ["tabStrip", "[data-osio-pane-active] [data-osio-tabstrip], [data-osio-tabstrip]"],
  ["titleBar", "[data-osio-editor-titlebar], div.sticky:has([aria-label=\"Open page configuration\"])"],
];

/** Heights (px, rounded) of each chrome band above the page title, plus the gap and the total. */
export async function measureChrome(page) {
  const title = pageTitleEditor(page).first();
  await title.waitFor();
  const titleTop = await title.evaluate((el) => el.getBoundingClientRect().top);
  const bands = await page.evaluate(({ bands, titleTop }) => {
    const out = {};
    let lastBottom = 0;
    for (const [name, selector] of bands) {
      const el = [...document.querySelectorAll(selector)].find((node) => {
        const r = node.getBoundingClientRect();
        return r.height > 0 && r.width > 0 && r.bottom <= titleTop + 1 && getComputedStyle(node).visibility !== "hidden";
      });
      if (!el) continue;
      const r = el.getBoundingClientRect();
      out[name] = Math.round(r.height);
      lastBottom = Math.max(lastBottom, r.bottom);
    }
    out.pageHead = Math.round(titleTop - lastBottom);
    out.total = Math.round(titleTop);
    return out;
  }, { bands: BANDS, titleTop });
  return bands;
}
