import assert from "node:assert/strict";
import test from "node:test";

import { fileExtension, indentsWithTabs, languageById, languageForFileName } from "../../src/features/ide/model/ideLanguages.ts";
import { codeBlockOf, createCodeFileBlock, languageOfCodeFile } from "../../src/features/ide/model/codeFile.ts";
import type { PageEntry } from "../../src/entities/page/model/types.ts";

test("fileExtension: dotfiles, paths, multi-dot, no extension", () => {
  assert.equal(fileExtension("main.py"), "py");
  assert.equal(fileExtension("a.b.c.tsx"), "tsx");
  assert.equal(fileExtension("src/app/run.sh"), "sh");
  assert.equal(fileExtension("Dockerfile"), "dockerfile"); // no dot → whole name, lowered
  assert.equal(fileExtension("README"), "readme");
  assert.equal(fileExtension("Main.PY"), "py"); // case-insensitive
});

test("languageForFileName: extension → language, else plaintext", () => {
  assert.equal(languageForFileName("main.py").id, "python");
  assert.equal(languageForFileName("app.cpp").id, "cpp");
  assert.equal(languageForFileName("a.h").id, "c"); // .h maps to C, not C++
  assert.equal(languageForFileName("run.sh").id, "shell");
  assert.equal(languageForFileName("index.tsx").id, "typescript");
  assert.equal(languageForFileName("Dockerfile").id, "dockerfile");
  assert.equal(languageForFileName("mystery.zzz").id, "plaintext"); // unknown → fallback
  assert.equal(languageForFileName("noext").id, "plaintext");
});

test("languageById: known id resolves, unknown falls back to plaintext", () => {
  assert.equal(languageById("go").id, "go");
  assert.equal(languageById("plaintext").id, "plaintext");
  assert.equal(languageById("does-not-exist").id, "plaintext");
  assert.equal(languageById(undefined).id, "plaintext");
});

test("createCodeFileBlock + codeBlockOf round-trip", () => {
  const block = createCodeFileBlock("main.py", "print('hi')");
  assert.equal(block.type, "code");
  assert.equal(block.language, "python");
  assert.equal(block.fileName, "main.py");
  assert.equal(block.content, "print('hi')");
  assert.equal(block.lineNumbers, true);
  assert.ok(block.id.length > 0);

  const page: PageEntry = { _id: "p1", title: "main.py", workspaceId: "w1", surface: "code", content: [block] };
  assert.equal(codeBlockOf(page)?.id, block.id);
  assert.equal(codeBlockOf({ _id: "p2", title: "empty", workspaceId: "w1" }), undefined);
});

// .omd is the osionos page dialect: Markdown plus front-matter, so the code editor highlights it as Markdown.
test("an .omd page file opens as Markdown", () => {
  assert.equal(languageForFileName("Roadmap.omd")?.id, "markdown");
  assert.equal(languageForFileName("_folder.omd")?.id, "markdown");
});

test("indentsWithTabs: make needs tabs, gofmt and 42's norm write them, everything else spaces", () => {
  for (const name of ["Makefile", "makefile", "GNUmakefile", "src/rules.mk", "libft/ft_strlen.c", "get_next_line.h", "main.go"]) {
    assert.equal(indentsWithTabs(name), true, name);
  }
  for (const name of ["app.py", "index.ts", "README.md", "Makefile.md", "notes.omd", "main.cpp"]) {
    assert.equal(indentsWithTabs(name), false, name);
  }
});

// The language stored in a code page is what its name meant on the day the file was made. Beta's
// Makefiles held "plaintext" and stayed uncolored after the editor learned Makefiles (2026-12-14).
test("a code page takes the language of its name, not the one stored when it was made", () => {
  const page = (title: string, language: string, content = ""): PageEntry => ({
    _id: "p", title, workspaceId: "w1", surface: "code", content: [{ ...createCodeFileBlock(title, content), language }],
  });
  assert.equal(languageOfCodeFile(page("Makefile", "plaintext")).id, "makefile");
  assert.equal(languageOfCodeFile(page("theme.scss", "css")).id, "scss");
  assert.equal(languageOfCodeFile(page("devil", "plaintext", "#!/usr/bin/env bash\nset -eu\n")).id, "shell");
  assert.equal(languageOfCodeFile(page("notes", "python")).id, "python"); // a name that says nothing keeps what is stored
  assert.equal(languageOfCodeFile(page("notes.txt", "plaintext")).id, "plaintext");
  assert.equal(languageOfCodeFile({ _id: "p", title: "main.go", workspaceId: "w1" }).id, "go"); // content not loaded yet
  assert.equal(languageOfCodeFile(undefined).id, "plaintext");
});
