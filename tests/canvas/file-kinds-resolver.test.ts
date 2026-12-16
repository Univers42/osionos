/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   file-kinds-resolver.test.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync } from "node:fs";

import { CLASSIC_LAYER } from "../../src/shared/file-kinds/packs/classic.ts";
import { modernLayer } from "../../src/shared/file-kinds/packs/modern/layer.ts";
import { resolveFileIcon } from "../../src/shared/file-kinds/resolver.ts";
import type { FileIconLayer, FileIconRef } from "../../src/shared/file-kinds/types.ts";

// FI-3 table test: 219 file names + 36 folder names pinned to the Modern pack (Material
// Icon Theme at 8d12ab25bf8ba6ba0de82496c8e0462f3538875c). Expectations were verified
// against Material's own definitions, including the places where kind ≠ language (FI-1):
// mod.pl is Prolog's icon while the IDE language stays Perl, and .mdc is an image icon
// while the IDE language stays Markdown. The registry reads the language, never writes it.
// [name, kindId] — kindId is the Material icon name; the SVG is <kindId>.svg.
const FILES: readonly (readonly [string, string])[] = [
  ["main.ts","typescript"], ["app.tsx","react_ts"], ["comp.jsx","react"],
  ["index.js","javascript"], ["mod.mjs","javascript"], ["mod.cjs","javascript"],
  ["app.mts","typescript"], ["app.cts","typescript"], ["main.d.ts","typescript-def"],
  ["app.test.ts","test-ts"], ["lib.spec.tsx","test-jsx"], ["comp.test.js","test-js"],
  ["comp.spec.jsx","test-jsx"], ["vite.config.ts","vite"], ["next.config.js","next"],
  ["tailwind.config.ts","tailwindcss"], ["jest.config.js","jest"], ["babel.config.json","babel"],
  ["main.py","python"], ["stub.pyi","python"], ["mod.pyw","python"],
  ["lib.rs","rust"], ["main.go","go"], ["go.mod","go-mod"],
  ["code.c","c"], ["head.h","h"], ["impl.cpp","cpp"],
  ["impl.cc","cpp"], ["impl.cxx","cpp"], ["head.hpp","hpp"],
  ["head.hxx","hpp"], ["head.h++","hpp"], ["tpl.ipp","cpp"],
  ["tpl.tpp","cpp"], ["inline.inl","hpp"], ["Main.java","java"],
  ["mod.kt","kotlin"], ["mod.kts","kotlin"], ["mod.scala","scala"],
  ["build.sbt","sbt"], ["mod.cs","csharp"], ["mod.fs","fsharp"],
  ["mod.fsx","fsharp"], ["mod.ml","ocaml"], ["mod.m","objective-c"],
  ["mod.mm","objective-cpp"], ["app.swift","swift"], ["main.dart","dart"],
  ["mod.jl","julia"], ["mod.hs","haskell"], ["mod.lua","lua"],
  ["mod.pl","prolog"], ["mod.pm","perl"], ["mod.rb","ruby"],
  ["task.rake","ruby"], ["pkg.gemspec","ruby"], ["index.php","php"],
  ["mod.ex","elixir"], ["mod.exs","elixir"], ["mod.erl","erlang"],
  ["mod.sh","console"], ["mod.bash","console"], ["mod.zsh","console"],
  ["mod.ps1","powershell"], ["mod.bat","console"], ["mod.cmd","console"],
  ["mod.r","r"], ["mod.tcl","tcl"], ["mod.vb","visualstudio"],
  ["mod.coffee","coffee"], ["mod.sol","solidity"], ["mod.asm","assembly"],
  ["mod.s","assembly"], ["mod.pas","pascal"], ["mod.clj","clojure"],
  ["mod.cljs","clojure"], ["mod.groovy","groovy"], ["build.gradle","gradle"],
  ["page.html","html"], ["page.htm","html"], ["style.css","css"],
  ["style.scss","sass"], ["style.sass","sass"], ["style.less","less"],
  ["comp.vue","vue"], ["comp.svelte","svelte"], ["site.astro","astro"],
  ["tpl.hbs","handlebars"], ["tpl.pug","pug"], ["tpl.twig","twig"],
  ["tpl.liquid","liquid"], ["page.cshtml","razor"], ["mod.wgsl","shader"],
  ["mod.glsl","shader"], ["data.json","json"], ["data.jsonc","json"],
  ["data.json5","json"], ["data.yaml","yaml"], ["data.yml","yaml"],
  ["data.toml","toml"], ["data.xml","xml"], ["data.csv","table"],
  ["query.sql","database"], ["query.graphql","graphql"], ["schema.proto","proto"],
  ["doc.md","markdown"], ["doc.mdx","mdx"], ["doc.rst","markdown"],
  ["notes.txt","document"], ["app.log","log"], ["config.ini","settings"],
  ["config.cfg","settings"], ["config.conf","settings"], ["config.env","tune"],
  [".env.local","tune"], [".env.example","tune"], ["settings.properties","settings"],
  ["infra.tf","terraform"], ["main.bicep","bicep"], ["deploy.yaml","yaml"],
  ["data.lock","lock"], ["package-lock.json","nodejs"], ["pnpm-lock.yaml","pnpm"],
  ["yarn.lock","yarn"], ["pic.svg","svg"], ["pic.png","image"],
  ["pic.jpg","image"], ["pic.jpeg","image"], ["pic.gif","image"],
  ["pic.webp","image"], ["pic.ico","image"], ["clip.mp4","video"],
  ["clip.webm","video"], ["song.mp3","audio"], ["song.wav","audio"],
  ["song.flac","audio"], ["pack.zip","zip"], ["pack.tar","zip"],
  ["pack.gz","zip"], ["pack.7z","zip"], ["pack.rar","zip"],
  ["font.ttf","font"], ["font.woff","font"], ["font.woff2","font"],
  ["doc.pdf","pdf"], ["doc.docx","word"], ["sheet.xlsx","table"],
  ["slides.pptx","powerpoint"], ["app.exe","exe"], ["lib.so","dll"],
  ["Dockerfile","docker"], ["dockerfile","docker"], ["Containerfile","docker"],
  ["Makefile","makefile"], ["makefile","makefile"], ["GNUMakefile","makefile"],
  ["Gemfile","gemfile"], ["Rakefile","ruby"], ["Jenkinsfile","jenkins"],
  ["Vagrantfile","vagrant"], ["Brewfile","ruby"], ["Podfile","ruby"],
  [".gitignore","git"], [".dockerignore","git"], [".editorconfig","editorconfig"],
  [".eslintrc","eslint"], [".prettierrc","prettier"], [".babelrc","babel"],
  [".npmrc","npm"], [".bashrc","file"], [".zshrc","file"],
  [".clang-format","settings"], [".htaccess","xml"], ["LICENSE","license"],
  ["README","readme"], ["README.md","readme"], ["CHANGELOG.md","changelog"],
  ["Cargo.toml","toml"], ["pyproject.toml","python-misc"], ["requirements.txt","python-misc"],
  ["setup.py","python"], ["CMakeLists.txt","cmake"], ["meson.build","meson"],
  ["BUILD.bazel","bazel"], ["WORKSPACE","document"], ["flake.nix","nix"],
  ["shell.nix","nix"], ["default.nix","nix"], ["Procfile","heroku"],
  ["Justfile","just"], [".gitattributes","git"], [".gitmodules","git"],
  ["docker-compose.yml","docker"], ["compose.yaml","docker"], ["nginx.conf","nginx"],
  ["httpd.conf","settings"], ["README.MD","readme"], ["DOCKERFILE","docker"],
  ["Main.TS","typescript"], ["dir/sub/main.py","python"], ["/abs/path/lib.rs","rust"],
  ["  spaced.ts  ","typescript"], ["main.py.bak","database"], ["config.conf.template","template"],
  ["unit.service.in","settings"], ["app.ts.dist","typescript"], ["notes.md.sample","markdown"],
  ["page.omd","markdown"], ["doc.xmd","markdown"], ["w.mkd","markdown"],
  ["mod.mdc","image"], ["notes.mdown","markdown"], ["mystery","document"],
  ["My notes","document"], ["Meeting 10.18","document"], ["Q3.pdf","pdf"],
  ["file.unknownext","document"], ["noext.","document"], [".hidden","document"],
];

// [name, closedKindId, openKindId] — affix variants (_src, .src…) come from Material's
// extendFolderNames, applied by modernLayer at load.
const FOLDERS: readonly (readonly [string, string, string])[] = [
  ["src","folder-src","folder-src-open"], ["SRC","folder-src","folder-src-open"],
  ["source","folder-src","folder-src-open"], ["node_modules","folder-node","folder-node-open"],
  [".github","folder-github","folder-github-open"], ["github","folder-github","folder-github-open"],
  ["docs","folder-docs","folder-docs-open"], ["test","folder-test","folder-test-open"],
  ["tests","folder-test","folder-test-open"], ["__tests__","folder-test","folder-test-open"],
  ["dist","folder-dist","folder-dist-open"], ["build","folder-dist","folder-dist-open"],
  ["public","folder-public","folder-public-open"], ["assets","folder-resource","folder-resource-open"],
  ["styles","folder-css","folder-css-open"], ["components","folder-components","folder-components-open"],
  ["hooks","folder-hook","folder-hook-open"], ["lib","folder-lib","folder-lib-open"],
  ["utils","folder-utils","folder-utils-open"], ["api","folder-api","folder-api-open"],
  [".git","folder-git","folder-git-open"], ["vendor","folder-lib","folder-lib-open"],
  ["target","folder-target","folder-target-open"], ["out","folder-dist","folder-dist-open"],
  ["coverage","folder-coverage","folder-coverage-open"], ["__mocks__","folder-mock","folder-mock-open"],
  ["e2e","folder-coverage","folder-coverage-open"], ["scripts","folder-scripts","folder-scripts-open"],
  ["config","folder-config","folder-config-open"], [".vscode","folder-vscode","folder-vscode-open"],
  ["mystery-folder","folder","folder-open"], ["My Folder","folder","folder-open"],
  ["_src","folder-src","folder-src-open"], ["-src","folder-src","folder-src-open"],
  ["__src__","folder-src","folder-src-open"], [".src","folder-src","folder-src-open"],
];

const urlOf = (kind: string): string => `/assets/${kind}.svg`;
const kindOf = (ref: FileIconRef): string => {
  if (ref.kind !== "image") return `${ref.kind}:${ref.kind === "glyph" ? ref.glyph : ref.char}`;
  return ref.url.startsWith("/assets/") && ref.url.endsWith(".svg") ? ref.url.slice("/assets/".length, -".svg".length) : ref.url;
};
const MODERN = modernLayer(urlOf);

test("FI-3: the Modern table resolves 219 names to their pinned kind (≥200 required)", () => {
  assert.ok(FILES.length >= 200);
  for (const [name, kind] of FILES) {
    assert.equal(kindOf(resolveFileIcon([MODERN, CLASSIC_LAYER], name, false, false)), kind, name);
  }
});

test("FI-3: folders resolve named closed/open kinds, affixes and case included", () => {
  for (const [name, closed, open] of FOLDERS) {
    assert.equal(kindOf(resolveFileIcon([MODERN, CLASSIC_LAYER], name, true, false)), closed, `${name} closed`);
    assert.equal(kindOf(resolveFileIcon([MODERN, CLASSIC_LAYER], name, true, true)), open, `${name} open`);
  }
});

const img = (url: string): FileIconRef => ({ kind: "image", url });
// A user-override layer (unit 2) has exact names and extensions only; the pack layer has
// the full rung chain. The resolver must search layers in order, rungs within a layer.
const USER: FileIconLayer = {
  byName: new Map([["report.pdf", img("user:report")]]),
  byExtension: new Map([["pdf", img("user:pdf")], ["py", img("user:py")]]),
};
const PACK: FileIconLayer = {
  byName: new Map([["dockerfile", img("pack:docker")], ["other.pdf", img("pack:other")]]),
  byCompound: new Map([["d.ts", img("pack:dts")], ["test.ts", img("pack:test-ts")], ["ts", img("pack:compound-ts")]]),
  byExtension: new Map([["ts", img("pack:ext-ts")], ["pdf", img("pack:pdf")]]),
  byLanguage: new Map([["python", img("pack:lang-python")]]),
  genericFile: img("pack:generic"),
  genericFolder: { closed: img("pack:folder"), open: img("pack:folder-open") },
};

test("FI-3 precedence: user exact name > user extension > pack exact name", () => {
  assert.equal(kindOf(resolveFileIcon([USER, PACK], "report.pdf", false, false)), "user:report");
  assert.equal(kindOf(resolveFileIcon([USER, PACK], "other.pdf", false, false)), "user:pdf");
  assert.equal(kindOf(resolveFileIcon([USER, PACK], "Dockerfile", false, false)), "pack:docker");
});

test("FI-3 precedence: compound longest first, then compound over extension", () => {
  assert.equal(kindOf(resolveFileIcon([PACK], "main.d.ts", false, false)), "pack:dts");
  assert.equal(kindOf(resolveFileIcon([PACK], "app.test.ts", false, false)), "pack:test-ts");
  assert.equal(kindOf(resolveFileIcon([PACK], "main.ts", false, false)), "pack:compound-ts");
});

test("FI-3 precedence: language id rung after every layer, user extension beats it", () => {
  // x.py matches no name/compound/extension in either layer; the language rung fires.
  assert.equal(kindOf(resolveFileIcon([USER, PACK], "x.unknownext", false, false)), "pack:generic");
  const noUserPy: FileIconLayer = { byName: USER.byName };
  assert.equal(kindOf(resolveFileIcon([noUserPy, PACK], "x.py", false, false)), "pack:lang-python");
  assert.equal(kindOf(resolveFileIcon([USER, PACK], "x.py", false, false)), "user:py");
});

test("FI-3 precedence: generics and the built-in last resort", () => {
  assert.equal(kindOf(resolveFileIcon([PACK], "mystery", false, false)), "pack:generic");
  assert.equal(kindOf(resolveFileIcon([PACK], "mystery-dir", true, false)), "pack:folder");
  assert.equal(kindOf(resolveFileIcon([PACK], "mystery-dir", true, true)), "pack:folder-open");
  assert.deepEqual(resolveFileIcon([], "mystery", false, false), { kind: "glyph", glyph: "file-code", tint: "language" });
  assert.deepEqual(resolveFileIcon([], "src", true, false), { kind: "glyph", glyph: "folder" });
  assert.deepEqual(resolveFileIcon([], "src", true, true), { kind: "glyph", glyph: "folder-open" });
});

test("FI-3 case rule: keys and names are lowercase; a leading dot is not an extension", () => {
  assert.equal(kindOf(resolveFileIcon([MODERN], "README.MD", false, false)), "readme");
  assert.equal(kindOf(resolveFileIcon([MODERN], "DOCKERFILE", false, false)), "docker");
  assert.equal(kindOf(resolveFileIcon([MODERN], "SRC", true, false)), "folder-src");
  assert.equal(kindOf(resolveFileIcon([MODERN], "dir/sub/Main.PY", false, false)), "python");
});

test("FI-4/FI-5: the offline pack includes exactly the referenced SVGs", () => {
  const icons = new URL("../../src/shared/file-kinds/packs/modern/icons/", import.meta.url);
  const referenced = new Set<string>();
  modernLayer((kind) => {
    referenced.add(`${kind}.svg`);
    return kind;
  });
  assert.deepEqual(new Set(readdirSync(icons)), referenced);
});
