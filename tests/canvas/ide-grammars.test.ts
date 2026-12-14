// Every language the editor can color: Monaco's shipped grammars are all reachable from a file
// name, and ours (ideMonarch.ts) give each kind of file the classes that make it readable.
// The samples run through Monaco's own Monarch lexer, not a copy of it.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import test from "node:test";

import { IDE_LANGUAGES, languageForFileName } from "../../src/features/ide/model/ideLanguages.ts";
import { canFormat } from "../../src/features/ide/model/formatCode.ts";
import { MONARCH_DEFINITIONS } from "../../src/features/ide/model/ideMonarch.ts";
import { lspServerFor } from "../../src/features/ide/model/lspClient.ts";
import { buildEditorTheme, resolveEditorColors } from "../../src/features/ide/ui/editorPalette.ts";

const { compile } = await import("monaco-editor/editor/standalone/common/monarch/monarchCompile.js");
const { MonarchTokenizer } = await import("monaco-editor/editor/standalone/common/monarch/monarchLexer.js");

// The lexer asks its services only for embedded languages and the line-length limit.
const languageService = { isRegisteredLanguageId: () => false, getLanguageIdByLanguageName: () => null, getLanguageIdByMimeType: () => null, requestBasicLanguageFeatures: () => undefined };
const themeService = { getColorTheme: () => ({ tokenTheme: { match: () => 0 } }) };
const configurationService = { getValue: () => 20_000, onDidChangeConfiguration: () => ({ dispose: () => undefined }) };

/** Each non-blank piece of `text` with the class our grammar `id` gives it. */
function classesOf(id: string, text: string): Map<string, string> {
  const tokenizer = new MonarchTokenizer(languageService, themeService, id, compile(id, MONARCH_DEFINITIONS[id].language), configurationService);
  const classes = new Map<string, string>();
  let state = tokenizer.getInitialState();
  for (const line of text.split("\n")) {
    const { tokens, endState } = tokenizer.tokenize(line, true, state);
    tokens.forEach((token: { offset: number; type: string }, index: number) => {
      const piece = line.slice(token.offset, tokens[index + 1]?.offset ?? line.length).trim();
      if (piece) classes.set(piece, token.type.replace(new RegExp(String.raw`\.?${id}$`), "").replace(/^source$/, ""));
    });
    state = endState;
  }
  return classes;
}

const SAMPLES: Record<string, { text: string; expect: Record<string, string> }> = {
  makefile: {
    text: [
      "# build", "NAME := app", "cflags ?= -Wall", ".PHONY: all clean", "include config.mk", "all: $(NAME)",
      "\t$(CC) -o $@ $^", "obj/%.o: src/%.c", '\t@echo "cc $<"', "SRCS = $(wildcard src/*.c)", "ifeq ($(OS),Linux)", "endif",
    ].join("\n"),
    expect: {
      "# build": "comment", NAME: "key", cflags: "key", ".PHONY": "keyword", include: "keyword", all: "entity.name.function",
      "obj/%.o": "entity.name.function", "$(CC)": "variable", "$@": "variable", '"cc $<"': "string", wildcard: "predefined",
      ifeq: "keyword", "$(OS)": "variable", endif: "keyword",
    },
  },
  conf: {
    text: [
      "# edge", "user nginx;", "server {", "\tlisten 80 http2;", "\ttry_files $uri =404;", '\tadd_header Cache-Control "no-cache" always;',
      "\tgzip on;", "}", "maxmemory 256mb", "port: 27017", "[mysqld]", "bind-address = 127.0.0.1",
    ].join("\n"),
    expect: {
      "# edge": "comment", user: "keyword", listen: "keyword", "80": "number", http2: "", $uri: "variable", '"no-cache"': "string",
      on: "constant", "256mb": "number", port: "key", "[mysqld]": "type", "bind-address": "key", "127.0.0.1": "number",
    },
  },
  dotenv: {
    text: ["# secrets", 'export API_URL="https://x.test/a#b"', "PORT=8080 # default", "NAME=${USER}_dev", "COLOR=#fff"].join("\n"),
    expect: { "# secrets": "comment", export: "keyword", API_URL: "key", '"https://x.test/a#b"': "string", PORT: "key", "# default": "comment", "${USER}": "variable", "#fff": "" },
  },
  ignore: {
    text: ["# deps", "node_modules/", "!keep.txt", "**/*.log"].join("\n"),
    expect: { "# deps": "comment", "!": "keyword", "**": "regexp", "*": "regexp", "/": "delimiter", "keep.txt": "" },
  },
  diff: {
    text: ["diff --git a/x b/x", "--- a/x", "+++ b/x", "@@ -1,2 +1,2 @@ fn", "-old", "+new", " same"].join("\n"),
    expect: { "diff --git a/x b/x": "meta", "--- a/x": "type", "+++ b/x": "type", "@@ -1,2 +1,2 @@": "keyword", "-old": "markup.deleted", "+new": "markup.inserted", same: "" },
  },
  asm: {
    text: ["; exit", "section .text", "global _start", "_start:", "\tmov rax, 60", "\txor %edi, %edi", "\tsyscall", ".loop: add x0, max, #0x10 // arm"].join("\n"),
    expect: {
      "; exit": "comment", section: "keyword", "_start:": "entity.name.function", mov: "keyword", rax: "variable.predefined", "60": "number",
      "%edi": "variable.predefined", syscall: "keyword", ".loop:": "entity.name.function", x0: "variable.predefined", max: "", "#0x10": "number", "// arm": "comment",
    },
  },
};

for (const [id, sample] of Object.entries(SAMPLES)) {
  test(`${id}: each kind of piece takes its class`, () => {
    const classes = classesOf(id, sample.text);
    for (const [piece, expected] of Object.entries(sample.expect)) assert.equal(classes.get(piece), expected, `${id}: ${JSON.stringify(piece)}`);
  });
}

test("every class our grammars emit has a color rule, or is plain on purpose", () => {
  const colors = resolveEditorColors({
    bg: "#ffffff", fg: "#111111", fgMuted: "#666666", border: "#dddddd", chipBg: "#eeeeee", headerBg: "#f5f5f5", accent: "#3366ff", danger: "#cc0000",
    warning: "#cc8800", selection: "#cce0ff", activeLine: "#f0f0f0", bracket: "#999999", effectiveBg: "#ffffff", effectiveFg: "#111111",
    syntax: { keyword: "#a00", string: "#0a0", number: "#00a", comment: "#888", function: "#70a", type: "#a50", property: "#05a", tag: "#070", attr: "#707", literal: "#640" },
  });
  const ruled = buildEditorTheme(colors).rules.filter((rule) => rule.foreground).map((rule) => rule.token);
  const colored = (type: string) => ruled.some((token) => type === token || type.startsWith(`${token}.`));
  // Monaco draws these in the editor's own foreground: punctuation, names, operators, brackets.
  const plain = new Set(["", "delimiter", "identifier", "operator"]);
  const uncolored = new Set<string>();
  for (const id of Object.keys(SAMPLES)) for (const type of classesOf(id, SAMPLES[id].text).values()) if (!plain.has(type) && !type.startsWith("delimiter.") && !colored(type)) uncolored.add(`${id}: ${type}`);
  assert.deepEqual([...uncolored], []);
});

const require = createRequire(import.meta.url);
const definitions = join(dirname(require.resolve("monaco-editor/editor/standalone/common/monarch/monarchCompile.js")), "../../../../languages/definitions");
/** What Monaco registers: every language id with the file extensions it claims. */
const shipped = readdirSync(definitions, { withFileTypes: true }).filter((entry) => entry.isDirectory()).flatMap((entry) => {
  const source = readFileSync(join(definitions, entry.name, "register.js"), "utf8");
  return source.split("registerLanguage(").slice(1).map((block) => ({
    id: /id:\s*"([^"]+)"/.exec(block)?.[1] ?? "",
    extensions: [.../extensions:\s*\[([^\]]*)\]/.exec(block)?.[1].matchAll(/"\.([^"]+)"/g) ?? []].map((match) => match[1].toLowerCase()),
  }));
});

test("every grammar Monaco ships is reached by a file name, and every grammar a language names exists", () => {
  assert.ok(shipped.length >= 80, `only ${shipped.length} shipped languages read`);
  const used = new Set(IDE_LANGUAGES.map((language) => language.monacoId));
  // mdx opens as Markdown (preview, formatter); .s is our assembly, not MIPS alone; the rest have no file extension in Monaco either.
  const unreached = shipped.map((language) => language.id).filter((id) => !used.has(id) && !["mdx", "mips", "redshift"].includes(id) && !id.startsWith("freemarker2."));
  assert.deepEqual(unreached, []);
  const known = new Set([...shipped.map((language) => language.id), ...Object.keys(MONARCH_DEFINITIONS)]);
  assert.deepEqual([...used].filter((id) => !known.has(id)), []);
});

test("the grammars registered as ours are the ones defined, and none doubles one Monaco ships", () => {
  const registered = /const OWN_GRAMMARS = \[([^\]]*)\]/.exec(readFileSync("src/features/ide/model/monacoLanguages.ts", "utf8"))?.[1] ?? "";
  assert.deepEqual([...registered.matchAll(/"([^"]+)"/g)].map((match) => match[1]).sort(), Object.keys(MONARCH_DEFINITIONS).sort());
  assert.deepEqual(shipped.map((language) => language.id).filter((id) => id in MONARCH_DEFINITIONS), []);
});

// Monarch looks a fence's name up among language names before ids, so an extension that is
// another language's id would take that language's fences.
test("a fence name that is a language id names that language", () => {
  const ids = new Set([...shipped.map((language) => language.id), ...Object.keys(MONARCH_DEFINITIONS)]);
  const taken = IDE_LANGUAGES.flatMap((language) => [language.id, ...language.extensions].filter((name) => ids.has(name) && name !== language.monacoId && name !== "mdx").map((name) => `${language.id}: ${name}`));
  assert.deepEqual(taken, []);
});

test("the technologies this workspace is built with each open in their own language", () => {
  const cases: Record<string, string> = {
    "main.tf": "hcl", "prod.tfvars": "hcl", "docker-bake.hcl": "hcl", Dockerfile: "dockerfile", "Dockerfile.dev": "dockerfile", "api.Dockerfile": "dockerfile",
    "docker-compose.yml": "yaml", "deployment.yaml": "yaml", Makefile: "makefile", GNUmakefile: "makefile", "rules.mk": "makefile", "Makefile.am": "makefile",
    "Cargo.toml": "toml", "Cargo.lock": "toml", "main.c": "c", "list.hpp": "cpp", "vec.tpp": "cpp", "libasm.s": "asm", ".env": "dotenv", ".env.local": "dotenv",
    ".env.example": "dotenv", ".gitignore": "ignore", ".dockerignore": "ignore", "Dockerfile.dockerignore": "ignore", "nginx.conf": "conf",
    "default.conf.template": "conf", "fix.patch": "diff", "unit.service.in": "ini", ".editorconfig": "ini", ".npmrc": "ini", "sonar.properties": "ini",
    "go.mod": "gomod", "commands.bats": "bats", ".zshrc": "shell", "settings.json.example": "json", "events.jsonl": "jsonl", "README.md": "markdown",
    "welcome.xmd": "markdown", "rule.mdc": "markdown", "Eyebrow.astro": "astro", "Draw.svelte": "svelte", "App.vue": "vue", "theme.scss": "scss",
    "schema.graphql": "graphql", "api.proto": "proto", Jenkinsfile: "groovy", Gemfile: "ruby", "build.gradle.kts": "kotlin", "query.pgsql": "pgsql",
  };
  for (const [name, id] of Object.entries(cases)) assert.equal(languageForFileName(name).id, id, name);
});

test("a script with no telling name is read from its first line; a name always wins", () => {
  const cases: [string, string, string][] = [
    ["devil", "#!/usr/bin/env bash", "shell"], ["pre-commit", "#!/bin/sh -e", "shell"], ["tool", "#!/usr/bin/env -S python3.12 -u", "python"],
    ["cli", "#!/usr/bin/env node", "javascript"], ["rules", "#!/usr/bin/make -f", "makefile"], ["notes", "# not a script", "plaintext"],
    ["LICENSE", "", "plaintext"], ["main.py", "#!/bin/sh", "python"],
  ];
  for (const [name, firstLine, id] of cases) assert.equal(languageForFileName(name, firstLine).id, id, `${name} ${firstLine}`);
});

// gopls read a go.mod opened as Go source and reported it broken (seen in review, 2026-12-14).
test("a file that borrows a grammar borrows none of the language's tools", () => {
  const borrowed: Record<string, string> = { "go.mod": "go", "go.work": "go", "commands.bats": "shell", "events.jsonl": "json", "App.vue": "html", "Draw.svelte": "html", "Eyebrow.astro": "html" };
  for (const [name, grammar] of Object.entries(borrowed)) {
    const language = languageForFileName(name);
    assert.equal(language.monacoId, grammar, name);
    assert.deepEqual([language.runnable, language.formatterId, canFormat(language.id), lspServerFor(language.id)], [false, undefined, false, null], name);
  }
  assert.equal(languageForFileName("suite", "#!/usr/bin/env bats").id, "bats");
});
