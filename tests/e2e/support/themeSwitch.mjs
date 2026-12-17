// Switches the running app to each shipped theme with the app's own writer, the way picking a theme
// in Settings does, so a spec can check what a surface looks like after a live switch (the owner's
// rule of 2026-12-16: contrast holds after a live switch, in every theme).
// Caveat: it imports the app's modules by their source path, so it works against the dev server
// only; the production build serves bundles with no such paths.

export const shippedThemeNames = (page) =>
  page.evaluate(async () => (await import("/src/shared/config/themes/index.ts")).SHIPPED_THEMES.map((theme) => theme.name));

export async function applyShippedTheme(page, name) {
  await page.evaluate(async (wanted) => {
    const { SHIPPED_THEMES } = await import("/src/shared/config/themes/index.ts");
    const { compileTheme } = await import("/src/shared/config/themeDoc.ts");
    const { applyCompiledTheme } = await import("/src/shared/config/themeApply.ts");
    applyCompiledTheme(compileTheme(SHIPPED_THEMES.find((theme) => theme.name === wanted)));
  }, name);
  // Past any colour transition the theme starts.
  await page.waitForTimeout(350);
}
