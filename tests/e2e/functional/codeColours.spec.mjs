// Code keeps its colours in the Monochrome palette: a code file's keyword and string spans
// paint different hues (the quiet coloured Theme set), and Settings > Appearance > Code
// colours switches them to greys (Monochrome) or the shared vivid set (Colourful) live —
// no reload, the attribute and the stored appearance follow, and Theme brings the first
// colours back. Before 2026-12-15 the mono palette painted every syntax role grey.
import { expect, test } from "@playwright/test";
import { bootApp } from "../perf/perfHarness.mjs";

const FILE = { name: "colours.ts", text: 'const colour = "paint";\n// note\n' };

/** The painted colour of the smallest run holding each piece (as ideGrammars reads them). */
const colorsOf = (page) => page.evaluate(() => {
  const runs = [...document.querySelectorAll(".monaco-editor .view-line > span > span")]
    .map((run) => ({ text: run.textContent.replaceAll(String.fromCharCode(0xa0), " "), color: getComputedStyle(run).color }));
  const smallest = (piece) => runs.filter((run) => run.text.includes(piece)).sort((a, b) => a.text.length - b.text.length)[0]?.color ?? null;
  return { keyword: smallest("const"), string: smallest('"paint"') };
});

const channels = (color) => (color ?? "").match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [];
const chromaOf = (color) => { const [r, g, b] = channels(color); return Math.max(r, g, b) - Math.min(r, g, b); };
const hueOf = (color) => {
  const [r, g, b] = channels(color);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (delta === 0) return 0;
  const segment = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return (segment * 60 + 360) % 360;
};
const hueDistance = (a, b) => { const d = Math.abs(hueOf(a) - hueOf(b)); return Math.min(d, 360 - d); };
const coloured = (colors) => chromaOf(colors.keyword) >= 10 && chromaOf(colors.string) >= 10 && hueDistance(colors.keyword, colors.string) >= 60;
const grey = (colors) => chromaOf(colors.keyword) <= 2 && chromaOf(colors.string) <= 2 && colors.keyword !== colors.string;

test("mono keeps code coloured, and Code colours switches the set without a reload", async ({ page }) => {
  test.setTimeout(300_000); // cold Vite compile of the Monaco chunk
  await page.addInitScript(() => {
    localStorage.setItem("osionos:palette", "mono");
    localStorage.setItem("osionos:theme-mode", "light");
  });
  await bootApp(page);
  await page.locator("[data-osio-workbench]").waitFor({ state: "visible", timeout: 60_000 });
  await page.evaluate(([name, body]) => globalThis.__perfOpenCodePage(name, body), [FILE.name, FILE.text]);
  await expect.poll(async () => coloured(await colorsOf(page)), { timeout: 150_000, message: "the file is tokenized in the quiet coloured set" }).toBe(true);
  const themeColors = await colorsOf(page);
  await page.evaluate(() => { globalThis.__codeColoursNoReload = true; });

  await page.getByRole("tab", { name: "Settings", exact: true }).first().click();
  const region = page.getByRole("region", { name: "Settings", exact: true });
  await region.waitFor();
  await page.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Appearance", exact: true }).click();
  await region.locator('[data-settings-anchor="code-colours"]').waitFor();
  const choice = (name) => region.getByRole("group", { name: "Code colours" }).getByRole("tab", { name, exact: true });
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("osionos:appearance") ?? "{}").codeColours);

  await choice("Monochrome").click();
  await expect(page.locator("html")).toHaveAttribute("data-code-colours", "monochrome");
  await expect.poll(async () => grey(await colorsOf(page)), { timeout: 30_000, message: "Monochrome paints greys" }).toBe(true);
  expect(await stored()).toBe("monochrome");
  const greyColors = await colorsOf(page);

  await choice("Colourful").click();
  await expect(page.locator("html")).toHaveAttribute("data-code-colours", "colourful");
  await expect.poll(async () => coloured(await colorsOf(page)), { timeout: 30_000, message: "Colourful paints hues" }).toBe(true);
  const vividColors = await colorsOf(page);
  expect(vividColors.keyword).not.toBe(greyColors.keyword);
  expect(vividColors.keyword).not.toBe(themeColors.keyword);
  expect(await stored()).toBe("colourful");

  await choice("Theme").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-code-colours", /.*/);
  await expect.poll(async () => (await colorsOf(page)).keyword, { timeout: 30_000, message: "Theme brings the palette's set back" }).toBe(themeColors.keyword);
  expect(await stored()).toBe("theme");
  expect(await page.evaluate(() => globalThis.__codeColoursNoReload)).toBe(true);
});