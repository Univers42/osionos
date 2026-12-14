// One writer for <html data-material>, the attribute the Liquid Glass stylesheets select on
// (src/app/styles/liquid-glass.css). Two things ask for the material: a theme, with its
// `material` token, and the Liquid Glass surface (appearance.ts), which wears it on any theme.
// A theme whose token is "none" refuses it. A visit with themes off or in safe mode shows the
// built-in look: themeApply.ts, the app's theme writer, hands in that check when it loads. This
// file imports nothing, because the desktop files frame bundles theme.ts and must not reach the
// feature flags (ADR 0099 LF7); without the check, as there, no material is written.
// index.html mirrors all of this before first paint.

/** Whether this visit may wear a material at all; false until themeApply.ts says how to tell. */
let mayWear: () => boolean = () => false;

/** What the applied theme says: a material, "none", or undefined when it has no say. */
let themeMaterial: string | undefined;

/**
 * themeApply.ts hands in the visit's check (themes on, not safe mode) once, when it loads. It
 * writes nothing now: at that point no theme has spoken yet, and a write would drop the
 * attribute index.html painted until the boot pass put it back, one frame later.
 */
export function gateMaterial(check: () => boolean) {
  mayWear = check;
}

/** themeApply.ts passes only a value from MATERIALS, or undefined. */
export function setThemeMaterial(material: string | undefined) {
  themeMaterial = material;
  syncMaterial();
}

/** Writes the attribute from the theme's say and the surface <html> wears now. */
export function syncMaterial() {
  if (typeof document === "undefined") return;
  const { dataset } = document.documentElement;
  const asked = themeMaterial ?? (dataset.surface === "liquid" ? "liquid-glass" : "none");
  if (asked !== "none" && mayWear()) dataset.material = asked;
  else delete dataset.material;
}
