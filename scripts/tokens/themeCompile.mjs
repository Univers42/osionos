// A theme document's `--osio-*` map, one property per token. Browser-safe: the
// app compiles with it (src/shared/config/themeDoc.ts) and scripts/tokens/prePaint.mjs
// compiles the default theme for index.html with the same code.

import { THEME_GROUPS } from "../bridge-theme-rules.mjs";

const PLAIN_LENGTH = /^\d{1,3}(?:\.\d{1,3})?(?:px|rem)$/;
const CORNER_KEY = /^(?:radius(?:-[a-z]+)?|[a-z]+-radius)$/;

/**
 * A corner token's plain length scaled by the Sharp/Round setting; anything else (pill, scale, calc, var) as written.
 *
 * Caveat: a pill pinned as a plain length under 1000px (not `radius-full`) is scaled too; pin it as 9999px+ or as radius-full to stay a pill.
 */
function scaleCorner(key, value) {
  if (!CORNER_KEY.test(key) || key === "radius-full" || key === "radius-scale" || !PLAIN_LENGTH.test(value)) return value;
  return `calc(${value} * var(--osio-radius-scale, 1))`;
}

/** @param {{ base?: string, palette?: string, colors?: Record<string, string>, layout?: Record<string, string>, fonts?: Record<string, string> }} doc */
export function compileThemeDoc(doc) {
  /** @type {Record<string, string>} */
  const vars = {};
  for (const group of THEME_GROUPS) {
    for (const [key, value] of Object.entries(doc[group] ?? {})) vars[`--osio-${key}`] = scaleCorner(key, value);
  }
  // The liquid-glass canvas paints its own corner lights; a theme's backdrop must win there too,
  // so the backdrop also feeds --osio-glass-lights (liquid-glass-surfaces.css). "none" refuses the
  // backdrop in both materials; a theme that sets no backdrop leaves the corner lights' fallback.
  if (vars["--osio-canvas-backdrop"] !== undefined) vars["--osio-glass-lights"] = vars["--osio-canvas-backdrop"];
  return { ...(doc.base ? { base: doc.base } : {}), ...(doc.palette ? { palette: doc.palette } : {}), vars };
}
