import { DEFAULT_FILE_ICONS, parseFileIcons, type FileIconsSetting } from "@/shared/file-kinds/settings";
import { FIXED_ACCENT_PALETTES, GENERATED_ACCENTS } from "./accents.generated";

/* ── Appearance — accent, density, corners, text size, accessibility, caret, surface ──
 * <html> attributes and one number, all stored together under one key.
 * Each sits at its default when absent, so a person who never opens the
 * panel carries no attribute and no stored value. Accent colours are in
 * accents.generated.css, density/corners/text size in appearance.css, surface/depth/borders in surface.css. index.html
 * mirrors applyAppearance() before first paint.
 *
 * The five accessibility axes (link underline, motion, animated images,
 * hovercards, URL paste) live here too: they are the same kind of choice —
 * one <html> attribute, one stored value, applied before first paint — so one
 * panel reads one object instead of five. */

export interface AccentMeta {
  /** matches `[data-accent="<id>"]` in accents.generated.css; "cobalt" is the default and has no block. */
  id: string;
  label: string;
  /** the preset's solid accent in light mode, for the picker swatch. */
  swatch: string;
  /** the same in dark mode: the accent a person gets there is lighter than the light one. */
  swatchDark: string;
}

/** Every accent preset, default first, generated with its CSS by scripts/build-tokens.mjs. */
export const ACCENT_PRESETS: readonly AccentMeta[] = GENERATED_ACCENTS;

/** Palettes whose own accent no preset or custom hue replaces (the AAA palette). */
export { FIXED_ACCENT_PALETTES };

export const CUSTOM_ACCENT = "custom";

export type Density = "comfortable" | "compact";
export type Roundness = "sharp" | "default" | "round";
export type UiScale = "small" | "default" | "large";
/** "always" underlines every link at rest; "default" keeps today's rules. */
export type LinkUnderline = "default" | "always";
/** "auto" shows a scrollbar thumb only under the pointer or focus; "always" keeps it drawn. */
export type Scrollbars = "auto" | "always";
/** "system" follows the OS; "reduce"/"full" override it in either direction. */
export type MotionPreference = "system" | "reduce" | "full";
/** "play" always animates; "still" never does; "system" follows the motion choice. */
export type AnimatedImages = "play" | "system" | "still";
/** "on" opens a card on hover; "off" opens it on click or keyboard instead. */
export type Hovercards = "on" | "off";
/** "link" turns a pasted bare URL into a link; "plain" keeps the text. */
export type UrlPaste = "link" | "plain";
/** The caret's ink: the accent, the text colour, or one of the block tint inks. */
export const CARET_COLORS = ["accent", "text", "blue", "green", "purple", "red", "orange", "pink"] as const;
export type CaretColor = (typeof CARET_COLORS)[number];
/** "bar" blinking is the native caret; any other choice is drawn by the app (features/theme/model/drawnCaret.ts). */
export type CaretShape = "bar" | "thick" | "block" | "underscore";
export type CaretBlink = "on" | "off";

/** How floating surfaces are drawn: opaque, translucent over a blur (frosted), or frosted plus a coloured canvas and a see-through sidebar (glass). */
export const SURFACES = ["solid", "frosted", "glass", "liquid"] as const;
export type Surface = (typeof SURFACES)[number];
/** How far panes and menus lift off the canvas, along the e0..e5 ladder. */
export const ELEVATIONS = ["default", "flat", "deep"] as const;
export type Elevation = (typeof ELEVATIONS)[number];
/** The hairline round panes and menus: the palette's, none, or its stronger one. */
export const BORDERS = ["default", "none", "strong"] as const;
export type Borders = (typeof BORDERS)[number];
/** What the solid buttons are made of under the Liquid Glass material: its painted gloss, or real
 *  glass drawn by the liquid-glass engine, which bends light and swells under a press. */
export const GLASS_CONTROLS = ["plain", "refracting"] as const;
export type GlassControls = (typeof GLASS_CONTROLS)[number];

/** How a page or tab comes in when it becomes the visible one. */
export const PAGE_TRANSITIONS = ["none", "fade", "blur", "slide", "scale"] as const;
export type PageTransition = (typeof PAGE_TRANSITIONS)[number];
/** How popovers, menus and dialogs open: today's pop, or another entrance. */
export const OVERLAY_TRANSITIONS = ["default", "none", "fade", "blur", "zoom"] as const;
export type OverlayTransition = (typeof OVERLAY_TRANSITIONS)[number];
/** A scale on every animation duration. */
export const MOTION_SPEEDS = ["default", "slow", "fast"] as const;
export type MotionSpeed = (typeof MOTION_SPEEDS)[number];
/** The curve every animation settles on; "standard" leaves the theme's own. */
export const EASINGS = ["standard", "snappy", "smooth", "bouncy"] as const;
export type Easing = (typeof EASINGS)[number];
/** What a button does while it is pressed. */
export const PRESS_FEEDBACKS = ["default", "none", "squish"] as const;
export type PressFeedback = (typeof PRESS_FEEDBACKS)[number];
/** How a dragged tab moves through a tab strip: the tabs part to open a gap, or a thin line marks the spot. */
export const DRAG_MOTIONS = ["slide", "line"] as const;
export type DragMotion = (typeof DRAG_MOTIONS)[number];
/** Which syntax set editors and code blocks paint: the palette's own (coloured for a grey
 *  palette), one shared vivid set, or greys. Selects the set in tokens.generated.css. */
export const CODE_COLOURS = ["theme", "colourful", "monochrome"] as const;
export type CodeColours = (typeof CODE_COLOURS)[number];

export interface Appearance {
  /** a preset id, or "custom" to use `hue`. */
  accent: string;
  /** the custom accent's hue in whole degrees, 0..359. */
  hue: number;
  density: Density;
  radius: Roundness;
  uiScale: UiScale;
  linkUnderline: LinkUnderline;
  scrollbars: Scrollbars;
  motion: MotionPreference;
  animatedImages: AnimatedImages;
  hovercards: Hovercards;
  urlPaste: UrlPaste;
  caretColor: CaretColor;
  caretShape: CaretShape;
  caretBlink: CaretBlink;
  surface: Surface;
  elevation: Elevation;
  borders: Borders;
  glassControls: GlassControls;
  pageTransition: PageTransition;
  overlayTransition: OverlayTransition;
  motionSpeed: MotionSpeed;
  easing: Easing;
  pressFeedback: PressFeedback;
  dragMotion: DragMotion;
  codeColours: CodeColours;
  /** Which file-icon pack and variant the explorer draws (file-icons ruling FI-17/FI-21).
   *  Not a DOM attribute: the rows read it from the live appearance, not from <html>. */
  fileIcons: FileIconsSetting;
}

export const DEFAULT_APPEARANCE: Appearance = {
  accent: ACCENT_PRESETS[0].id,
  hue: 260,
  density: "comfortable",
  radius: "default",
  uiScale: "default",
  linkUnderline: "default",
  scrollbars: "auto",
  motion: "system",
  animatedImages: "play",
  hovercards: "on",
  urlPaste: "link",
  caretColor: "accent",
  caretShape: "bar",
  caretBlink: "on",
  surface: "solid",
  elevation: "default",
  borders: "default",
  // Refracting for a profile with nothing stored. A stored appearance is the whole object, so a
  // profile that ever changed any axis keeps the "plain" it stored (ruling "glass kit 3", G3-9).
  glassControls: "refracting",
  pageTransition: "none",
  overlayTransition: "default",
  motionSpeed: "default",
  easing: "standard",
  pressFeedback: "default",
  dragMotion: "slide",
  codeColours: "theme",
  fileIcons: DEFAULT_FILE_ICONS,
};

const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

function parseHue(value: unknown): number {
  const hue = typeof value === "number" ? Math.round(value) + 0 : Number.NaN;
  return hue >= 0 && hue <= 359 ? hue : DEFAULT_APPEARANCE.hue;
}

/** A stored appearance, each field checked on its own: whatever is unknown, out of range or
 *  malformed falls back to that field's default, so a corrupt value never reaches the DOM. */
export function parseAppearance(raw: string | null): Appearance {
  let stored: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? "");
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) stored = parsed as Record<string, unknown>;
  } catch {
    // Unparseable storage is the same as none: the defaults below.
  }
  const accents = [...ACCENT_PRESETS.map((preset) => preset.id), CUSTOM_ACCENT];
  return {
    accent: oneOf(stored.accent, accents, DEFAULT_APPEARANCE.accent),
    hue: parseHue(stored.hue),
    density: oneOf(stored.density, ["comfortable", "compact"], DEFAULT_APPEARANCE.density),
    radius: oneOf(stored.radius, ["sharp", "default", "round"], DEFAULT_APPEARANCE.radius),
    uiScale: oneOf(stored.uiScale, ["small", "default", "large"], DEFAULT_APPEARANCE.uiScale),
    linkUnderline: oneOf(stored.linkUnderline, ["default", "always"], DEFAULT_APPEARANCE.linkUnderline),
    scrollbars: oneOf(stored.scrollbars, ["auto", "always"], DEFAULT_APPEARANCE.scrollbars),
    motion: oneOf(stored.motion, ["system", "reduce", "full"], DEFAULT_APPEARANCE.motion),
    animatedImages: oneOf(stored.animatedImages, ["play", "system", "still"], DEFAULT_APPEARANCE.animatedImages),
    hovercards: oneOf(stored.hovercards, ["on", "off"], DEFAULT_APPEARANCE.hovercards),
    urlPaste: oneOf(stored.urlPaste, ["link", "plain"], DEFAULT_APPEARANCE.urlPaste),
    caretColor: oneOf(stored.caretColor, CARET_COLORS, DEFAULT_APPEARANCE.caretColor),
    caretShape: oneOf(stored.caretShape, ["bar", "thick", "block", "underscore"], DEFAULT_APPEARANCE.caretShape),
    caretBlink: oneOf(stored.caretBlink, ["on", "off"], DEFAULT_APPEARANCE.caretBlink),
    surface: oneOf(stored.surface, SURFACES, DEFAULT_APPEARANCE.surface),
    elevation: oneOf(stored.elevation, ELEVATIONS, DEFAULT_APPEARANCE.elevation),
    borders: oneOf(stored.borders, BORDERS, DEFAULT_APPEARANCE.borders),
    glassControls: oneOf(stored.glassControls, GLASS_CONTROLS, DEFAULT_APPEARANCE.glassControls),
    pageTransition: oneOf(stored.pageTransition, PAGE_TRANSITIONS, DEFAULT_APPEARANCE.pageTransition),
    overlayTransition: oneOf(stored.overlayTransition, OVERLAY_TRANSITIONS, DEFAULT_APPEARANCE.overlayTransition),
    motionSpeed: oneOf(stored.motionSpeed, MOTION_SPEEDS, DEFAULT_APPEARANCE.motionSpeed),
    easing: oneOf(stored.easing, EASINGS, DEFAULT_APPEARANCE.easing),
    pressFeedback: oneOf(stored.pressFeedback, PRESS_FEEDBACKS, DEFAULT_APPEARANCE.pressFeedback),
    dragMotion: oneOf(stored.dragMotion, DRAG_MOTIONS, DEFAULT_APPEARANCE.dragMotion),
    codeColours: oneOf(stored.codeColours, CODE_COLOURS, DEFAULT_APPEARANCE.codeColours),
    fileIcons: parseFileIcons(stored.fileIcons),
  };
}
