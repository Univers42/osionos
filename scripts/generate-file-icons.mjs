/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   generate-file-icons.mjs                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// FI-4 (file-icons ruling 2026-12-15): regenerate the Modern pack from Material Icon
// Theme at ONE pinned commit. Run by hand, never at build:
//   node scripts/generate-file-icons.mjs            (fetches the pinned tarball)
//   node scripts/generate-file-icons.mjs --from <extracted-repo-dir>
// The output (TS tables + referenced SVGs + LICENSE + NOTICE) is committed, so a fresh
// clone builds offline and a regeneration is a reviewable diff. Network is used only
// to fetch the pinned commit. The definitions are TS with enums, which node's type
// stripping refuses, so the six definition modules are concatenated with a small
// transform (imports/types removed, enums → const objects) and evaluated as one module.

import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PINNED_SHA = "8d12ab25bf8ba6ba0de82496c8e0462f3538875c";
const REPO_DIR_NAME = `vscode-material-icon-theme-${PINNED_SHA}`;
const TARBALL_URL = `https://codeload.github.com/material-extensions/vscode-material-icon-theme/tar.gz/${PINNED_SHA}`;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src/shared/file-kinds/packs/modern");

const DEFINITION_FILES = [
  "src/core/models/icons/iconPack.ts",
  "src/core/models/icons/patterns/patterns.ts",
  "src/core/patterns/patterns.ts",
  "src/core/icons/fileIcons.ts",
  "src/core/icons/folderIcons.ts",
  "src/core/icons/languageIcons.ts",
];

// Material's canonical open-folder path (src/scripts/svg/generateOpenFolderIcons.ts, MIT).
const OPEN_FOLDER_PATH =
  "M14.483 6H4.721a1 1 0 0 0-.949.684L2 12V5h12a1 1 0 0 0-1-1H7.562a1 1 0 0 1-.64-.232l-.644-.536A1 1 0 0 0 5.638 3H2a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h11l2.403-5.606A1 1 0 0 0 14.483 6";
const CLOSED_FOLDER_PATH =
  "m6.922 3.768-.644-.536A1 1 0 0 0 5.638 3H2a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1H7.562a1 1 0 0 1-.64-.232";
const FILE_PATH =
  "m8.668 6h3.6641l-3.6641-3.668v3.668m-4.668-4.668h5.332l4 4v8c0 0.73828-0.59375 1.3359-1.332 1.3359h-8c-0.73828 0-1.332-0.59766-1.332-1.3359v-10.664c0-0.74219 0.59375-1.3359 1.332-1.3359m3.332 1.3359h-3.332v10.664h8v-6h-4.668z";
// The default file/folder icons are generated at Material's build time, not committed as
// files: its package.json defaults (files.color / folders.color #90a4ae, opacity 1,
// saturation 1) with the path constants above (fileGenerator.ts / folderGenerator.ts, MIT).
const DEFAULT_ICON_COLOR = "#90a4ae";
const defaultIconSvg = (d) => `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg"><path d="${d}" fill="${DEFAULT_ICON_COLOR}" /></svg>`;

function transform(source) {
  let out = source.replace(/^import[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "");
  out = out.replace(/^export type .*$/gm, "");
  out = out.replace(/export enum (\w+) \{([\s\S]*?)\n\}/g, (_m, name, body) => {
    const entries = body.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.trim())
      .filter((l) => /^[A-Za-z]\w*\s*=/.test(l))
      .map((l) => l.replace(/^([A-Za-z]\w*)\s*=\s*(.+?),?$/, "$1: $2,"));
    return `const ${name} = {\n${entries.join("\n")}\n};`;
  });
  out = out.replace(/:\s*(FileIcons\b|FolderTheme\[\]|LanguageIcon\[\]|FileIconWithPatterns\b|FileIcon\[\]|Patterns\b|string\[\]|never\b)/g, "");
  return out.replace(/^export const /gm, "const ");
}

async function loadDefinitions(repo) {
  const src = DEFINITION_FILES.map((f) => transform(readFileSync(path.join(repo, f), "utf8"))).join("\n");
  return import("data:text/javascript," + encodeURIComponent(`${src}\nexport { fileIcons, folderIcons, languageIcons };`));
}

// Last assignment wins, as in Material's own manifest generator (mapSpecificFileIcons).
// Definitions gated behind an icon pack (enabledFor) or disabled are skipped: the Modern
// pack is Material with no optional pack active, its default look.
function collectTables({ fileIcons, folderIcons, languageIcons }) {
  const names = new Map(), compounds = new Map(), extensions = new Map(), languages = new Map(), folders = new Map();
  const kinds = new Set([fileIcons.defaultIcon.name, "folder", "folder-open"]);
  const active = fileIcons.icons.filter((i) => !i.enabledFor && !i.disabled);
  for (const icon of active) {
    kinds.add(icon.name);
    for (const ext of icon.fileExtensions ?? []) (ext.includes(".") ? compounds : extensions).set(ext.toLowerCase(), icon.name);
    for (const name of icon.fileNames ?? []) names.set(name.toLowerCase(), icon.name);
  }
  // Material also lists optional designs with no lookup keys.
  const langActive = languageIcons.filter((i) => !i.enabledFor && i.ids.length > 0);
  for (const icon of langActive) {
    kinds.add(icon.name);
    for (const id of icon.ids) languages.set(id.toLowerCase(), icon.name);
  }
  const specific = folderIcons.find((t) => t.name === "specific");
  kinds.add(specific.defaultIcon.name);
  const folderActive = specific.icons.filter((i) => !i.enabledFor && !i.disabled);
  for (const icon of folderActive) {
    kinds.add(icon.name);
    kinds.add(`${icon.name}-open`);
    for (const name of icon.folderNames) folders.set(name.toLowerCase(), icon.name);
  }
  // A clone can be declared twice (file + language, e.g. `instructions`); one SVG per name.
  const cloneByName = new Map();
  for (const icon of [...active, ...folderActive, ...langActive]) {
    if (icon.clone && !cloneByName.has(icon.name)) cloneByName.set(icon.name, icon);
  }
  return { names, compounds, extensions, languages, folders, kinds, clones: [...cloneByName.values()] };
}

function hexToHsl(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let hue = 0;
  if (d !== 0) {
    if (max === r) hue = ((g - b) / d) % 6;
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return [hue, s, l];
}

function hslToHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

function collectColors(svg) {
  const colors = new Set();
  for (const m of svg.matchAll(/\b(?:fill|stroke|stop-color)="(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})"/g)) colors.add(m[1]);
  for (const m of svg.matchAll(/\b(?:fill|stroke|stop-color):\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})/g)) colors.add(m[1]);
  return [...colors];
}

// Caveat: approximates Material's chroma-js clone pipeline (darkest colour → the clone's
// base colour, the rest hue-rotated; a 2-colour icon also takes the base saturation). It
// misses the palette-column lightness nudges Material applies, so a clone can sit a shade
// off its upstream render. Regenerating against a new pin must re-check the clones.
function recolorSvg(svg, targetHex) {
  if (svg.includes("data-mit-no-recolor")) throw new Error("clone base has no-recolor zones; review by hand");
  const colors = collectColors(svg);
  if (colors.length === 0) return svg;
  const ordered = colors.sort((a, b) => hexToHsl(a)[2] - hexToHsl(b)[2]);
  const [targetHue, targetSat] = hexToHsl(targetHex);
  const replacements = new Map([[ordered[0], targetHex]]);
  for (let i = 1; i < ordered.length; i += 1) {
    const [, s, l] = hexToHsl(ordered[i]);
    replacements.set(ordered[i], hslToHex(targetHue, ordered.length === 2 ? targetSat : s, l));
  }
  return svg.replace(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g, (m) => replacements.get(m) ?? m);
}

function openFolderSvg(closed) {
  const tag = closed.match(/<path\b[^>]*\bid="folder"[^>]*>/);
  if (!tag || !/\bd="/.test(tag[0])) throw new Error("folder SVG has no #folder path with a d attribute");
  return closed.replace(tag[0], tag[0].replace(/\bd="[^"]*"/, `d="${OPEN_FOLDER_PATH}"`));
}

function materialPalette(repo) {
  const palette = new Map();
  const yml = readFileSync(path.join(repo, "material-colors.yml"), "utf8");
  for (const m of yml.matchAll(/- '(#[0-9A-Fa-f]{6})' # (.+)/g)) palette.set(m[2].trim().replace(/\s+/g, "-"), m[1]);
  return palette;
}

function copyIcons(repo, tables) {
  const iconsDir = path.join(repo, "icons");
  const outDir = path.join(OUT, "icons");
  mkdirSync(outDir, { recursive: true });
  const palette = materialPalette(repo);
  const synthesized = new Map([
    ["file", defaultIconSvg(FILE_PATH)],
    ["folder", defaultIconSvg(CLOSED_FOLDER_PATH)],
    ["folder-open", defaultIconSvg(OPEN_FOLDER_PATH)],
  ]);
  for (const clone of tables.clones) {
    const base = synthesized.get(clone.clone.base) ?? readFileSync(path.join(iconsDir, `${clone.clone.base}.svg`), "utf8");
    const target = palette.get(clone.clone.color) ?? clone.clone.color;
    if (!/^#[0-9a-fA-F]{6}$/.test(target)) throw new Error(`unknown clone colour ${clone.clone.color}`);
    synthesized.set(clone.name, recolorSvg(base, target));
  }
  const notes = [];
  for (const kind of [...tables.kinds].sort()) {
    let content = synthesized.get(kind);
    if (!content && kind.endsWith("-open")) {
      const closedKind = kind.slice(0, -5);
      content = openFolderSvg(synthesized.get(closedKind) ?? readFileSync(path.join(iconsDir, `${closedKind}.svg`), "utf8"));
    }
    if (!content) content = readFileSync(path.join(iconsDir, `${kind}.svg`), "utf8");
    writeFileSync(path.join(outDir, `${kind}.svg`), content);
    if (/licen|copyright/i.test(content)) notes.push(`${kind}.svg`);
  }
  return notes;
}

const HEADER = (name) => readFileSync(path.join(ROOT, "src/shared/file-kinds/nameParser.ts"), "utf8")
  .split("\n").slice(0, 12).join("\n").replace(/nameParser\.ts +/, name.padEnd(52)) + "\n";

function denseRecord(map, perLine) {
  const entries = [...map.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)},`);
  const lines = [];
  for (let i = 0; i < entries.length; i += perLine) lines.push(`  ${entries.slice(i, i + perLine).join(" ")}`);
  return lines.join("\n");
}

function writeTables(tables) {
  mkdirSync(OUT, { recursive: true });
  const record = (name, map, perLine) =>
    `export const ${name}: Readonly<Record<string, string>> = {\n${denseRecord(map, perLine)}\n};\n`;
  const generated = "// Generated by scripts/generate-file-icons.mjs from Material Icon Theme at\n"
    + `// ${PINNED_SHA} (MIT, see LICENSE and NOTICE). Do not edit by hand.\n`;
  writeFileSync(path.join(OUT, "kindNames.generated.ts"), HEADER("kindNames.generated.ts") + generated + record("MODERN_FILE_NAMES", tables.names, 10));
  writeFileSync(path.join(OUT, "kindExtensions.generated.ts"), HEADER("kindExtensions.generated.ts") + generated
    + record("MODERN_EXTENSIONS", tables.extensions, 10) + "\n" + record("MODERN_COMPOUNDS", tables.compounds, 10) + "\n" + record("MODERN_LANGUAGES", tables.languages, 10));
  writeFileSync(path.join(OUT, "kindFolders.generated.ts"), HEADER("kindFolders.generated.ts") + generated + record("MODERN_FOLDER_NAMES", tables.folders, 10));
}

function writeLicence(repo, notes, tables) {
  copyFileSync(path.join(repo, "LICENSE"), path.join(OUT, "LICENSE"));
  const notice = [
    "Material Icon Theme — vendored for the Modern file-icon pack (FI-19).",
    `Source: https://github.com/material-extensions/vscode-material-icon-theme`,
    `Pinned commit: ${PINNED_SHA} (fetched 2026-12-15).`,
    "Licence: MIT, verbatim in LICENSE beside this file.",
    `Regenerate: node scripts/generate-file-icons.mjs (see the script header).`,
    "",
    `Vendored: ${tables.kinds.size} SVGs (only the kinds the tables reference), the generated`,
    "kind tables, open-folder variants (Material's canonical open path replaces the #folder",
    "path) and colour clones (see the Caveat in the generator: an approximation of upstream).",
    "Skipped: icon-pack-gated definitions (enabledFor), light/highContrast variants (the base",
    "SVG serves both themes; mono and forced-colors cover contrast, FI-10), root-folder icons.",
    "",
    "Per-file licence scan (rg -il 'licen|copyright' over the vendored SVGs):",
    notes.length ? notes.map((n) => `  ${n}`).join("\n") : "  no per-file licence or copyright notes found.",
    "",
    "Brand logos identify file formats only (nominative use, as VS Code and GitHub ship them):",
    "never in marketing, app branding or store screenshots. A drop-on-request takes a",
    "one-line override. This is not legal advice; counsel is the owner's call.",
    "",
  ].join("\n");
  writeFileSync(path.join(OUT, "NOTICE"), notice);
}

async function main() {
  const from = process.argv.indexOf("--from");
  let repo = from > 0 ? path.resolve(process.argv[from + 1]) : null;
  let tmp = null;
  if (!repo) {
    tmp = mkdtempSync(path.join(tmpdir(), "material-icons-"));
    const tar = path.join(tmp, "material.tar.gz");
    execFileSync("curl", ["-sL", "--max-time", "120", "-o", tar, TARBALL_URL]);
    execFileSync("tar", ["xzf", tar, "-C", tmp]);
    repo = path.join(tmp, REPO_DIR_NAME);
  }
  const tables = collectTables(await loadDefinitions(repo));
  writeTables(tables);
  const notes = copyIcons(repo, tables);
  writeLicence(repo, notes, tables);
  const svgCount = readdirSync(path.join(OUT, "icons")).length;
  console.log(`modern pack: ${tables.names.size} names, ${tables.extensions.size} extensions, ${tables.compounds.size} compounds, ${tables.languages.size} languages, ${tables.folders.size} folder names, ${svgCount} SVGs`);
  if (notes.length) console.log(`per-file licence notes: ${notes.join(", ")}`);
  if (tmp) rmSync(tmp, { recursive: true, force: true });
}

await main();
