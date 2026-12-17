// Text contrast after a live switch to every shipped theme (the owner's rule, 2026-12-16:
// a surface that read well in one theme and not after a switch is a defect). The switch itself
// is themeSwitch.mjs's.
//
// Caveat: the ground is the stack of background colours under the text, blended where they
// are see-through; a background picture or a backdrop blur is not in the number, so text
// over either can read lower on screen than it does here.

import { applyShippedTheme, shippedThemeNames } from "./themeSwitch.mjs";

const MIN_RATIO = 4.5;

/** The texts under `selector` below 4.5:1, in the page's current theme. */
const lowTexts = (page, selector, theme, atLeast) => page.evaluate(([roots, name, wanted, min]) => {
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (color) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = "#000"; pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
  const over = ([r, g, b, a], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)];
  const ground = (el) => { const layers = []; for (let node = el; node; node = node.parentElement) { const c = rgba(getComputedStyle(node).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break; } return layers.reduceRight((under, layer) => over(layer, under), [255, 255, 255]); };
  const light = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const found = [];
  let measured = 0;
  for (const root of document.querySelectorAll(roots)) {
    for (const el of [root, ...root.querySelectorAll("*")]) {
      const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join("");
      if (!text || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      measured += 1;
      const back = ground(el);
      const ink = over(rgba(getComputedStyle(el).color), back);
      const [hi, lo] = [light(ink), light(back)].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      if (ratio < min) found.push(`${name}: "${text.slice(0, 24)}" ${ratio.toFixed(2)}`);
    }
  }
  if (measured < wanted) found.push(`${name}: only ${measured} texts measured`);
  return found;
}, [selector, theme, atLeast, MIN_RATIO]);

/** Switches the running page to every shipped theme in turn and returns each text under
 *  `selector` that reads below 4.5:1, as `<theme>: "<text>" <ratio>`. A theme where fewer than
 *  `atLeast` texts were measured is reported too, so a surface that drew nothing cannot pass. */
export async function lowContrastInEveryTheme(page, selector, atLeast) {
  const names = await shippedThemeNames(page);
  if (names.length < 2) return [`only ${names.length} shipped themes found`];
  const low = [];
  for (const name of names) {
    await applyShippedTheme(page, name);
    low.push(...(await lowTexts(page, selector, name, atLeast)));
  }
  return low;
}
