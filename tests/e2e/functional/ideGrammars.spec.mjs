// The code editor colors every kind of file. A TypeScript file gives the theme's keyword,
// string, comment and plain colors; a Makefile, a Terraform file, an .env, an nginx config, a
// patch, an assembly file and the fenced blocks of a README must paint the same roles in the
// same colors, which they only do once their grammar is registered, fetched and themed.
// Before 2026-12-14 the editor knew 30 of Monaco's 80 grammars and none for these files.
import { expect, test } from "@playwright/test";
import { bootApp } from "../perf/perfHarness.mjs";

const REFERENCE = { name: "reference.ts", text: 'const refname = "ref-s";\n// ref-note\n' };
const ROLES = { keyword: "const", string: '"ref-s"', comment: "// ref-note", plain: "refname" };

// piece of text → the role it must be painted as ("colored": anything but plain text).
const FILES = [
  { name: "Makefile", text: '# make-note\nNAME := app\nbuild: $(NAME)\n\t@echo "make-s"\n', pieces: { "# make-note": "comment", '"make-s"': "string", build: "colored", NAME: "colored" } },
  { name: "main.tf", text: '# tf-note\nvariable "region" {\n  default = "tf-s"\n}\n', pieces: { "# tf-note": "comment", '"tf-s"': "string" } },
  { name: ".env.local", text: '# env-note\nPORT=8080\nGREETING="env-s"\n', pieces: { "# env-note": "comment", '"env-s"': "string", PORT: "colored" } },
  { name: "nginx.conf", text: '# conf-note\nserver {\n\tlisten 80;\n\tadd_header X-Frame "conf-s";\n}\n', pieces: { "# conf-note": "comment", '"conf-s"': "string", listen: "keyword" } },
  { name: "fix.patch", text: "@@ -1 +1 @@\n-gone\n+added\n", pieces: { "+added": "string", "-gone": "colored", "@@ -1 +1 @@": "keyword" } },
  { name: "boot.s", text: "; asm-note\n_start:\n\tmov rax, 60\n", pieces: { "; asm-note": "comment", mov: "keyword", "_start:": "colored" } },
  {
    name: "README.md",
    text: '# Title\n\n```bash\n# sh-note\necho "sh-s"\n```\n\n```toml\n# toml-note\nname = "toml-s"\n```\n\n```yml\n# yml-note\nkey: "yml-s"\n```\n',
    pieces: { "# sh-note": "comment", '"sh-s"': "string", "# toml-note": "comment", '"toml-s"': "string", "# yml-note": "comment", '"yml-s"': "string" },
  },
];

/** The painted color of each piece: that of the smallest run of one color that holds it. */
const colorsOf = (page, pieces) => page.evaluate((wanted) => {
  const runs = [...document.querySelectorAll(".monaco-editor .view-line > span > span")].map((run) => ({ text: run.textContent.replaceAll("\u00a0", " "), color: getComputedStyle(run).color }));
  return wanted.map((piece) => runs.filter((run) => run.text.includes(piece)).sort((a, b) => a.text.length - b.text.length)[0]?.color ?? null);
}, pieces);

test("a file of any kind is painted in the theme's syntax colors", async ({ page }) => {
  test.setTimeout(300_000); // cold Vite compile of the Monaco chunk, then one grammar chunk per file
  await bootApp(page);
  await page.locator("[data-osio-workbench]").waitFor({ state: "visible", timeout: 60_000 });
  const open = ({ name, text }) => page.evaluate(([fileName, body]) => globalThis.__perfOpenCodePage(fileName, body), [name, text]);

  await open(REFERENCE);
  await expect.poll(async () => new Set(await colorsOf(page, Object.values(ROLES))).size, { timeout: 150_000, message: "the reference file is tokenized" }).toBe(4);
  const [keyword, string, comment, plain] = await colorsOf(page, Object.values(ROLES));
  const painted = { keyword, string, comment, plain };

  for (const file of FILES) {
    await open(file);
    const pieces = Object.keys(file.pieces);
    const asExpected = (colors) => pieces.map((piece, index) => {
      const role = file.pieces[piece];
      const ok = role === "colored" ? colors[index] !== null && colors[index] !== plain : colors[index] === painted[role];
      return ok ? "ok" : `${piece} is ${colors[index]}, not ${role}`;
    });
    await expect.poll(async () => asExpected(await colorsOf(page, pieces)), { timeout: 60_000, message: file.name }).toEqual(pieces.map(() => "ok"));
  }
});
