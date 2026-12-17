// Preferences, split by what a person came to change (H8): how it looks, how it
// moves, how editing behaves, and what it shares. The anchor ids are the ones the
// single Preferences section carried, so search hits and the old links keep
// resolving (settingsRedirects.ts maps "preferences" onto these four).
import { Lock, Palette, PenLine, Wind } from "lucide-react";

import { BRAND } from "@/shared/config/brand";
import type { SettingsSection } from "./sectionTypes";

export const PREFERENCE_SETTINGS_SECTIONS: readonly SettingsSection[] = [
  {
    id: "appearance", group: "preferences", label: "Appearance", title: "Appearance",
    subtitle: `Theme, color, density and background of ${BRAND.name}`, icon: Palette,
    anchors: [
      { id: "appearance", label: "Theme", keywords: ["appearance", "theme", "dark", "light"] },
      { id: "style", label: "Style", keywords: ["preset", "classic", "paper", "soft", "frost", "frosted", "aurora", "glass", "liquid", "surface", "depth", "shadow", "borders"] },
      { id: "color", label: "Color", keywords: ["accent", "caret", "cursor", "color", "colour", "hue", "palette"] },
      { id: "layout", label: "Layout and text", keywords: ["density", "compact", "corners", "radius", "round", "text size", "font size", "zoom"] },
      { id: "file-icons", label: "File icons", keywords: ["file icons", "icon pack", "modern", "classic", "emoji", "monochrome", "mono", "colour", "explorer", "file type", "svg"] },
      { id: "backgrounds", label: "Background", keywords: ["background", "wallpaper", "pattern", "photo", "unsplash", "gradient", "messenger", "sidebar"] },
      { id: "theme-tokens", label: "Theme tokens", keywords: ["tokens", "json", "reference", "variables", "css variables", "keys", "custom theme", "theme format"], description: "Every key a theme JSON accepts, with its current value." },
      { id: "theme-json", label: "Advanced theme (JSON)", keywords: ["json", "custom theme", "tokens", "css variables", "colors", "spacing", "fonts"] },
      { id: "appearance-backup", label: "Your appearance", keywords: ["export", "import", "backup", "json", "reset", "share", "copy", "download"] },
      { id: "about", label: "About", keywords: ["credits", "licence", "license", "attribution", "hero patterns", "geopattern"] },
    ],
  },
  {
    id: "motion", group: "preferences", label: "Motion", title: "Motion",
    subtitle: "How pages and menus move, and how fast", icon: Wind,
    anchors: [
      { id: "motion-page", label: "Page and tab transition", keywords: ["motion", "animation", "transition", "fade", "blur", "slide", "scale", "page", "tab"] },
      { id: "motion-overlay", label: "Menus and dialogs", keywords: ["motion", "animation", "transition", "popover", "menu", "dialog", "zoom", "blur", "fade"] },
      { id: "motion-speed", label: "Animation speed", keywords: ["motion", "animation", "speed", "slow", "fast", "duration"] },
      { id: "motion-easing", label: "Easing style", keywords: ["motion", "animation", "easing", "curve", "bounce", "bouncy", "snappy", "smooth", "spring"] },
      { id: "motion-press", label: "Button press", keywords: ["motion", "animation", "press", "click", "button", "squish", "feedback", "tap"] },
      { id: "motion-drag", label: "Tab dragging", keywords: ["motion", "animation", "drag", "tab", "reorder", "slide", "line", "gap"] },
    ],
  },
  {
    id: "editing", group: "preferences", label: "Editing", title: "Editing",
    subtitle: "Input, accessibility, language and time", icon: PenLine,
    anchors: [
      { id: "input-options", label: "Input options", keywords: ["enter", "newline", "send"] },
      { id: "accessibility", label: "Accessibility", keywords: ["motion", "animation", "underline", "links", "hovercard", "gif", "paste", "url"] },
      { id: "language-time", label: "Language and time", keywords: ["language", "number", "date", "timezone", "week"] },
      { id: "desktop-app", label: "Desktop app", keywords: ["startup", "open", "last visited", "programs", "inside", "beta"] },
    ],
  },
  {
    id: "privacy", group: "preferences", label: "Privacy", title: "Privacy",
    subtitle: "Cookies, view history, discoverability and your data", icon: Lock,
    anchors: [{ id: "privacy", label: "Privacy", keywords: ["cookies", "view history", "discoverability", "export", "activity"] }],
  },
];
