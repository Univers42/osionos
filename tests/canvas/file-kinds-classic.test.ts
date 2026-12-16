/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   file-kinds-classic.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { CLASSIC_LAYER } from "../../src/shared/file-kinds/packs/classic.ts";
import { EMOJI_LAYER } from "../../src/shared/file-kinds/packs/emoji.ts";
import { modernLayer } from "../../src/shared/file-kinds/packs/modern/layer.ts";
import { resolveFileIcon } from "../../src/shared/file-kinds/resolver.ts";
import { DEFAULT_FILE_ICONS, parseFileIcons } from "../../src/shared/file-kinds/settings.ts";

// FI-8: Classic is today's ExplorerRowIcon output — outline Folder/FolderOpen, FileCode2
// in the language accent for every non-page file. The page branch (the item's own icon,
// else FileText) stays in the row component, ahead of any pack; the e2e spec pins it.
test("FI-8: Classic resolves folder closed/open, file and unknown to today's glyphs", () => {
  assert.deepEqual(resolveFileIcon([CLASSIC_LAYER], "src", true, false), { kind: "glyph", glyph: "folder" });
  assert.deepEqual(resolveFileIcon([CLASSIC_LAYER], "src", true, true), { kind: "glyph", glyph: "folder-open" });
  assert.deepEqual(resolveFileIcon([CLASSIC_LAYER], "main.ts", false, false), { kind: "glyph", glyph: "file-code", tint: "language" });
  assert.deepEqual(resolveFileIcon([CLASSIC_LAYER], "notes.txt", false, false), { kind: "glyph", glyph: "file-code", tint: "language" });
  assert.deepEqual(resolveFileIcon([CLASSIC_LAYER], "Meeting 10.18", false, false), { kind: "glyph", glyph: "file-code", tint: "language" });
});

test("FI-8: Classic is the generic fallback under a pack that lacks one", () => {
  const partial = modernLayer((kind) => `/assets/${kind}.svg`);
  const noGeneric = { byExtension: partial.byExtension };
  assert.deepEqual(resolveFileIcon([noGeneric, CLASSIC_LAYER], "mystery", false, false), { kind: "glyph", glyph: "file-code", tint: "language" });
  assert.deepEqual(resolveFileIcon([noGeneric, CLASSIC_LAYER], "mystery-dir", true, true), { kind: "glyph", glyph: "folder-open" });
});

test("FI-17: the Emoji pack draws text glyphs per family, folder and generic", () => {
  assert.deepEqual(resolveFileIcon([EMOJI_LAYER], "main.py", false, false), { kind: "emoji", char: "🐍" });
  assert.deepEqual(resolveFileIcon([EMOJI_LAYER], "app.tsx", false, false), { kind: "emoji", char: "⚛️" });
  assert.deepEqual(resolveFileIcon([EMOJI_LAYER], "Dockerfile", false, false), { kind: "emoji", char: "🐳" });
  assert.deepEqual(resolveFileIcon([EMOJI_LAYER], "mystery", false, false), { kind: "emoji", char: "📄" });
  assert.deepEqual(resolveFileIcon([EMOJI_LAYER], "node_modules", true, false), { kind: "emoji", char: "📦" });
  assert.deepEqual(resolveFileIcon([EMOJI_LAYER], "mystery-dir", true, false), { kind: "emoji", char: "📁" });
  assert.deepEqual(resolveFileIcon([EMOJI_LAYER], "mystery-dir", true, true), { kind: "emoji", char: "📂" });
});

// FI-18: a stored choice naming a pack or variant that is gone falls back, never throws.
test("FI-18: parseFileIcons falls back field by field and never throws", () => {
  assert.deepEqual(parseFileIcons(undefined), DEFAULT_FILE_ICONS);
  assert.deepEqual(parseFileIcons(null), DEFAULT_FILE_ICONS);
  assert.deepEqual(parseFileIcons("junk"), DEFAULT_FILE_ICONS);
  assert.deepEqual(parseFileIcons([]), DEFAULT_FILE_ICONS);
  assert.deepEqual(parseFileIcons({ pack: "catppuccin", variant: "neon" }), DEFAULT_FILE_ICONS);
  assert.deepEqual(parseFileIcons({ pack: "classic" }), { pack: "classic", variant: "colour" });
  assert.deepEqual(parseFileIcons({ variant: "mono" }), { pack: "modern", variant: "mono" });
  assert.deepEqual(parseFileIcons({ pack: "emoji", variant: "mono" }), { pack: "emoji", variant: "mono" });
});

test("FI-21: Modern colour is the default; Classic stays one choice away", () => {
  assert.deepEqual(DEFAULT_FILE_ICONS, { pack: "modern", variant: "colour" });
});
