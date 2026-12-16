/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   emoji.ts                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { FileIconLayer, FileIconRef, FolderIconPair } from "../types";

/** Extension families → one emoji each. A small, readable table on purpose: the
 *  Emoji pack is the lightweight personalisation choice, not a second registry. */
const FILE_FAMILIES: readonly (readonly [string, readonly string[]])[] = [
  ["🐍", ["py", "pyw", "pyi"]],
  ["🦀", ["rs"]],
  ["🐹", ["go"]],
  ["💎", ["rb", "rake", "gemspec"]],
  ["🐘", ["php"]],
  ["☕", ["java", "kt", "kts", "scala", "sc"]],
  ["🟨", ["js", "mjs", "cjs"]],
  ["🟦", ["ts", "mts", "cts"]],
  ["⚛️", ["jsx", "tsx"]],
  ["🐚", ["sh", "bash", "zsh", "ksh", "command"]],
  ["🌐", ["html", "htm", "xhtml"]],
  ["🎨", ["css", "scss", "sass", "less"]],
  ["📝", ["md", "markdown", "mdx", "mdown", "mkd", "mdc", "omd", "xmd", "rst"]],
  ["🧾", ["json", "jsonc", "json5", "jsonl", "ndjson", "webmanifest"]],
  ["📜", ["yml", "yaml", "toml", "ini", "cfg", "conf", "properties", "env"]],
  ["🗃️", ["sql", "pgsql", "psql", "mysql", "csv", "tsv"]],
  ["🖼️", ["svg", "png", "jpg", "jpeg", "gif", "webp", "ico", "bmp", "avif"]],
  ["🎬", ["mp4", "mov", "mkv", "webm", "avi"]],
  ["🎵", ["mp3", "wav", "ogg", "flac", "m4a"]],
  ["🗜️", ["zip", "tar", "gz", "tgz", "7z", "rar", "bz2", "xz"]],
  ["🔒", ["lock"]],
  ["⚙️", ["xml", "xsl", "xslt", "xsd", "dtd", "plist", "csproj", "props", "targets"]],
  ["📄", ["txt", "text", "log"]],
];

const FILE_NAMES: readonly (readonly [string, readonly string[]])[] = [
  ["🐳", ["dockerfile", "containerfile"]],
  ["🔑", [".env"]],
  ["🛠️", ["makefile", "gnumakefile"]],
  ["📦", ["package.json", "cargo.toml", "go.mod", "gemfile", "pipfile"]],
  ["🙈", [".gitignore", ".dockerignore"]],
];

const FOLDER_NAMES: readonly (readonly [string, readonly string[]])[] = [
  ["📦", ["node_modules", "vendor", "packages"]],
  ["🌿", [".git"]],
  ["🐙", [".github"]],
  ["📚", ["docs", "doc", "documentation"]],
  ["🧪", ["test", "tests", "__tests__", "spec"]],
  ["🏗️", ["build", "dist", "out", "target"]],
  ["🖼️", ["assets", "images", "img", "public"]],
];

const emoji = (char: string): FileIconRef => ({ kind: "emoji", char });

function index<T>(pairs: readonly (readonly [string, readonly string[]])[], value: (entry: string) => T): Map<string, T> {
  const map = new Map<string, T>();
  for (const [entry, keys] of pairs) for (const key of keys) map.set(key, value(entry));
  return map;
}

const folderPair = (char: string): FolderIconPair => ({ closed: emoji(char), open: emoji(char) });

/** The Emoji pack: text glyphs drawn in the same 22 px box as every other pack.
 *  Mono uses each platform glyph’s alpha as a mask for the theme ink. */
export const EMOJI_LAYER: FileIconLayer = {
  byName: index(FILE_NAMES, emoji),
  byExtension: index(FILE_FAMILIES, emoji),
  folders: index(FOLDER_NAMES, folderPair),
  genericFile: emoji("📄"),
  genericFolder: { closed: emoji("📁"), open: emoji("📂") },
};
