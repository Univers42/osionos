/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ideLanguages.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/07/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/09/19 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The IDE language registry — one record per language. It drives four things:
 * syntax highlighting (`monacoId`, resolved to a lazily loaded grammar by
 * monacoLanguages.ts), the tab icon accent, whether the runner can execute it
 * (`runnable` + `runCmd`, read by P3), and which formatter to use (`formatterId`,
 * read by P4). Adding a language = one record here (+ its toolchain in the
 * runner image if runnable). This file stays dependency-free ON PURPOSE: the
 * sidebar reads languageForFileName() for the file-dot color, and a module-scope
 * editor import here once rode that call into the entry chunk and dragged the
 * whole editor core into first paint. The grammar loaders live in
 * monacoLanguages.ts behind a dynamic import.
 *
 * `runCmd` uses `{file}` as the source-path placeholder; it is DATA consumed by
 * the sandboxed runner (P3), never executed client-side.
 *
 * Every grammar Monaco ships has a record here, and so does every grammar of ours
 * (ideMonarch.ts): tests/canvas/ide-grammars.test.ts reads Monaco's own registry
 * and fails on a shipped grammar no file name reaches.
 */
export interface IdeLanguage {
  /** Canonical id (the IDE's own language key). */
  id: string;
  label: string;
  /** File extensions (lowercase, no dot) that map to this language. */
  extensions: string[];
  /** Whole file names (lowercase) that are this language whatever follows their last dot. */
  names?: string[];
  /** The Monaco language id whose grammar highlights it (see monacoLanguages.ts). */
  monacoId: string;
  /** Brand accent (hex) for the file-tab dot + status bar — language identity,
   *  not a theme color, so a literal hex is correct (like the code-card dots). */
  accent: string;
  /** P3: can the sandboxed runner execute a file of this language. */
  runnable: boolean;
  /** P3: how the runner runs it (`{file}` = source path). Compiled langs compile
   *  then run in one shell line. Absent when not runnable. */
  runCmd?: string;
  /** P4: which formatter formats it. Absent when we have no formatter wired. */
  formatterId?: "prettier" | "black" | "clang-format" | "gofmt" | "rustfmt" | "google-java-format" | "shfmt";
}

/** A language the editor colors and nothing here runs or formats: its id is its grammar's. */
function colored(monacoId: string, label: string, accent: string, extensions: string[]): IdeLanguage {
  return { id: monacoId, label, extensions, accent, runnable: false, monacoId };
}

export const IDE_LANGUAGES: IdeLanguage[] = [
  { id: "python", label: "Python", extensions: ["py", "pyw", "pyi"], accent: "#3572A5", runnable: true, runCmd: "python3 {file}", formatterId: "black", monacoId: "python" },
  { id: "c", label: "C", extensions: ["c", "h"], accent: "#555555", runnable: true, runCmd: "gcc -O2 -std=c17 -o /tmp/a.out {file} && /tmp/a.out", formatterId: "clang-format", monacoId: "c" },
  { id: "cpp", label: "C++", extensions: ["cpp", "cc", "cxx", "hpp", "hh", "hxx", "h++", "ipp", "tpp", "inl"], accent: "#f34b7d", runnable: true, runCmd: "g++ -O2 -std=c++20 -o /tmp/a.out {file} && /tmp/a.out", formatterId: "clang-format", monacoId: "cpp" },
  { id: "java", label: "Java", extensions: ["java"], accent: "#b07219", runnable: true, runCmd: "cd /tmp && cp {file} Main.java && javac Main.java && java Main", formatterId: "google-java-format", monacoId: "java" },
  { id: "javascript", label: "JavaScript", extensions: ["js", "mjs", "cjs", "jsx"], accent: "#f1e05a", runnable: true, runCmd: "node {file}", formatterId: "prettier", monacoId: "javascript" },
  { id: "typescript", label: "TypeScript", extensions: ["ts", "tsx", "mts", "cts"], accent: "#3178c6", runnable: true, runCmd: "node --experimental-strip-types {file}", formatterId: "prettier", monacoId: "typescript" },
  { id: "rust", label: "Rust", extensions: ["rs"], accent: "#dea584", runnable: true, runCmd: "rustc -O -o /tmp/a.out {file} && /tmp/a.out", formatterId: "rustfmt", monacoId: "rust" },
  { id: "go", label: "Go", extensions: ["go"], accent: "#00ADD8", runnable: true, runCmd: "go run {file}", formatterId: "gofmt", monacoId: "go" },
  { id: "php", label: "PHP", extensions: ["php"], accent: "#4F5D95", runnable: true, runCmd: "php {file}", formatterId: "prettier", monacoId: "php" },
  { id: "sql", label: "SQL", extensions: ["sql"], accent: "#e38c00", runnable: false, formatterId: "prettier", monacoId: "sql" },
  { id: "html", label: "HTML", extensions: ["html", "htm", "xhtml"], accent: "#e34c26", runnable: false, formatterId: "prettier", monacoId: "html" },
  { id: "css", label: "CSS", extensions: ["css"], accent: "#563d7c", runnable: false, formatterId: "prettier", monacoId: "css" },
  { id: "scss", label: "Sass", extensions: ["scss", "sass"], accent: "#c6538c", runnable: false, formatterId: "prettier", monacoId: "scss" },
  { id: "less", label: "Less", extensions: ["less"], accent: "#1d365d", runnable: false, formatterId: "prettier", monacoId: "less" },
  { id: "json", label: "JSON", extensions: ["json", "jsonc", "json5", "webmanifest"], names: [".babelrc", ".eslintrc", ".prettierrc"], accent: "#cbcb41", runnable: false, formatterId: "prettier", monacoId: "json" },
  // ponytail: .mdx, .vue, .svelte and .astro take the nearest grammar (Markdown, HTML). Their own when one is asked for.
  { id: "markdown", label: "Markdown", extensions: ["md", "markdown", "mdx", "omd", "xmd", "mdc", "mdown", "mkd"], accent: "#083fa1", runnable: false, formatterId: "prettier", monacoId: "markdown" },
  { id: "xml", label: "XML", extensions: ["xml", "svg", "xsl", "xslt", "xsd", "dtd", "plist", "xaml", "csproj", "props", "targets"], accent: "#0060ac", runnable: false, formatterId: "prettier", monacoId: "xml" },
  { id: "yaml", label: "YAML", extensions: ["yml", "yaml"], names: [".clang-format", ".clang-tidy"], accent: "#cb171e", runnable: false, formatterId: "prettier", monacoId: "yaml" },
  // --- the long tail (Monaco Monarch grammars, or ideMonarch.ts when Monaco has none) ---
  { id: "shell", label: "Shell", extensions: ["sh", "bash", "zsh", "ksh", "command"], names: [".bashrc", ".bash_profile", ".bash_aliases", ".profile", ".zshrc", ".zshenv", ".zprofile", ".envrc"], accent: "#89e051", runnable: true, runCmd: "bash {file}", formatterId: "shfmt", monacoId: "shell" },
  { id: "ruby", label: "Ruby", extensions: ["rb", "rake", "gemspec"], names: ["gemfile", "rakefile", "vagrantfile", "brewfile", "podfile"], accent: "#701516", runnable: true, runCmd: "ruby {file}", monacoId: "ruby" },
  { id: "lua", label: "Lua", extensions: ["lua"], accent: "#000080", runnable: true, runCmd: "lua {file}", monacoId: "lua" },
  { id: "perl", label: "Perl", extensions: ["pl", "pm"], accent: "#0298c3", runnable: true, runCmd: "perl {file}", monacoId: "perl" },
  { id: "r", label: "R", extensions: ["r"], accent: "#198CE7", runnable: true, runCmd: "Rscript {file}", monacoId: "r" },
  { id: "haskell", label: "Haskell", extensions: ["hs"], accent: "#5e5086", runnable: true, runCmd: "runghc {file}", monacoId: "haskell" },
  { id: "clojure", label: "Clojure", extensions: ["clj", "cljs", "cljc", "edn"], accent: "#db5855", runnable: false, monacoId: "clojure" },
  { id: "swift", label: "Swift", extensions: ["swift"], accent: "#F05138", runnable: true, runCmd: "swift {file}", monacoId: "swift" },
  { id: "csharp", label: "C#", extensions: ["cs", "csx", "cake"], accent: "#178600", runnable: false, monacoId: "csharp" },
  { id: "kotlin", label: "Kotlin", extensions: ["kt", "kts"], accent: "#A97BFF", runnable: true, runCmd: "kotlinc {file} -include-runtime -d /tmp/a.jar && java -jar /tmp/a.jar", monacoId: "kotlin" },
  { id: "scala", label: "Scala", extensions: ["scala", "sc", "sbt"], accent: "#c22d40", runnable: true, runCmd: "scala {file}", monacoId: "scala" },
  { id: "objectivec", label: "Objective-C", extensions: ["m", "mm"], accent: "#438eff", runnable: false, monacoId: "objective-c" },
  { id: "dart", label: "Dart", extensions: ["dart"], accent: "#00B4AB", runnable: true, runCmd: "dart run {file}", monacoId: "dart" },
  { id: "julia", label: "Julia", extensions: ["jl"], accent: "#a270ba", runnable: true, runCmd: "julia {file}", monacoId: "julia" },
  { id: "erlang", label: "Erlang", extensions: ["erl", "hrl"], accent: "#B83998", runnable: false, monacoId: "erlang" },
  { id: "groovy", label: "Groovy", extensions: ["groovy", "gradle"], names: ["jenkinsfile"], accent: "#4298b8", runnable: true, runCmd: "groovy {file}", monacoId: "groovy" },
  { id: "powershell", label: "PowerShell", extensions: ["ps1", "psm1", "psd1"], accent: "#012456", runnable: true, runCmd: "pwsh {file}", monacoId: "powershell" },
  { id: "toml", label: "TOML", extensions: ["toml"], names: ["cargo.lock", "poetry.lock", "uv.lock", "pipfile"], accent: "#9c4221", runnable: false, monacoId: "toml" },
  { id: "dockerfile", label: "Dockerfile", extensions: ["dockerfile", "containerfile"], names: ["dockerfile", "containerfile"], accent: "#384d54", runnable: false, monacoId: "dockerfile" },
  // --- infrastructure and configuration ---
  // These borrow a grammar and none of the language's tools: gopls reads a go.mod opened as Go
  // source and reports it broken, bash cannot run a .bats file, and Prettier's HTML or JSON parser
  // would rewrite a component's script or refuse a file of one JSON value per line.
  { ...colored("go", "Go module", "#00ADD8", []), id: "gomod", names: ["go.mod", "go.work"] },
  { ...colored("shell", "Bats", "#89e051", ["bats"]), id: "bats" },
  { ...colored("json", "JSON Lines", "#cbcb41", ["jsonl", "ndjson"]), id: "jsonl" },
  { ...colored("html", "Vue", "#41b883", ["vue"]), id: "vue" },
  { ...colored("html", "Svelte", "#ff3e00", ["svelte"]), id: "svelte" },
  { ...colored("html", "Astro", "#ff5a03", ["astro"]), id: "astro" },
  { ...colored("makefile", "Makefile", "#427819", ["mk", "mak", "make"]), names: ["makefile", "gnumakefile"] },
  colored("hcl", "Terraform", "#844FBA", ["tf", "tfvars", "hcl"]),
  { ...colored("ini", "INI", "#d1dbe0", ["ini", "cfg", "properties", "service", "timer", "socket", "mount", "desktop"]), names: [".editorconfig", ".gitconfig", ".gitmodules", ".gitattributes", ".npmrc", ".shellcheckrc", ".pylintrc", ".flake8"] },
  { ...colored("conf", "Config", "#009639", ["conf", "cnf", "nginx"]), names: [".htaccess"] },
  { ...colored("dotenv", "Environment", "#ECD53F", ["env"]), names: [".env"] },
  colored("ignore", "Ignore list", "#f14e32", ["gitignore", "dockerignore"]),
  colored("diff", "Diff", "#88dddd", ["diff", "patch"]),
  colored("proto", "Protocol Buffers", "#4a90d9", ["proto"]),
  colored("graphql", "GraphQL", "#e10098", ["graphql", "gql"]),
  colored("bicep", "Bicep", "#519aba", ["bicep"]),
  colored("azcli", "Azure CLI", "#0078d4", ["azcli"]),
  colored("bat", "Batch", "#C1F12E", ["bat", "cmd"]),
  colored("pgsql", "PostgreSQL", "#336790", ["pgsql", "psql"]),
  colored("mysql", "MySQL", "#00758f", ["mysql"]),
  colored("redis", "Redis", "#D82C20", ["redis"]),
  colored("cypher", "Cypher", "#34c0eb", ["cypher", "cyp"]),
  colored("sparql", "SPARQL", "#0C4597", ["rq"]),
  colored("msdax", "DAX", "#f2c811", ["dax", "msdax"]),
  colored("powerquery", "Power Query", "#f2c811", ["pq", "pqm"]),
  // --- more programming languages ---
  colored("asm", "Assembly", "#6E4C13", ["s", "asm", "nasm"]),
  colored("elixir", "Elixir", "#6e4a7e", ["ex", "exs"]),
  colored("fsharp", "F#", "#b845fc", ["fs", "fsi", "fsx", "ml", "mli"]),
  colored("pascal", "Pascal", "#E3F171", ["pas", "pp", "p"]),
  colored("scheme", "Scheme", "#1e4aec", ["scm", "ss", "rkt"]),
  colored("tcl", "Tcl", "#e4cc98", ["tcl"]),
  colored("vb", "Visual Basic", "#945db7", ["vb"]),
  colored("coffeescript", "CoffeeScript", "#244776", ["coffee"]),
  colored("sol", "Solidity", "#AA6746", ["sol"]),
  colored("wgsl", "WGSL", "#1a5e9a", ["wgsl"]),
  colored("systemverilog", "SystemVerilog", "#DAE1C2", ["sv", "svh"]),
  colored("verilog", "Verilog", "#b2b7f8", ["v", "vh"]),
  colored("abap", "ABAP", "#E8274B", ["abap"]),
  colored("apex", "Apex", "#1797c0", ["cls"]),
  colored("qsharp", "Q#", "#fed659", ["qs"]),
  colored("typespec", "TypeSpec", "#4A3665", ["tsp"]),
  colored("st", "Structured Text", "#8a8a8a", ["st", "iecst"]),
  colored("sb", "Small Basic", "#8a8a8a", ["sb"]),
  colored("m3", "Modula-3", "#223388", ["m3", "i3", "mg", "ig"]),
  colored("ecl", "ECL", "#8a1267", ["ecl"]),
  colored("flow9", "Flow9", "#8a8a8a", ["flow"]),
  colored("lexon", "Lexon", "#8a8a8a", ["lex"]),
  colored("pla", "PLA", "#8a8a8a", ["pla"]),
  colored("postiats", "ATS", "#1ac620", ["dats", "sats", "hats"]),
  colored("cameligo", "CameLIGO", "#0e74ff", ["mligo"]),
  colored("pascaligo", "PascaLIGO", "#0e74ff", ["ligo"]),
  colored("aes", "Sophia", "#8a8a8a", ["aes"]),
  colored("csp", "CSP", "#8a8a8a", ["csp"]),
  // --- templates and documents ---
  colored("handlebars", "Handlebars", "#f7931e", ["hbs", "handlebars"]),
  colored("pug", "Pug", "#a86454", ["pug", "jade"]),
  colored("twig", "Twig", "#c1d026", ["twig"]),
  colored("liquid", "Liquid", "#67b8de", ["liquid"]),
  colored("razor", "Razor", "#512be4", ["cshtml"]),
  colored("freemarker2", "FreeMarker", "#0050b2", ["ftl", "ftlh", "ftlx"]),
  colored("restructuredtext", "reStructuredText", "#141414", ["rst"]),
];

/** Fallback for unknown / extensionless files: no highlighting, still editable. */
export const PLAINTEXT_LANGUAGE: IdeLanguage = {
  id: "plaintext",
  label: "Plain Text",
  extensions: ["txt", "text", "log"],
  accent: "#8a8a8a",
  runnable: false,
  monacoId: "plaintext",
};

const BY_ID = new Map<string, IdeLanguage>(IDE_LANGUAGES.map((l) => [l.id, l]));
const BY_EXT = new Map<string, IdeLanguage>();
const BY_NAME = new Map<string, IdeLanguage>();
for (const lang of IDE_LANGUAGES) {
  for (const ext of lang.extensions) if (!BY_EXT.has(ext)) BY_EXT.set(ext, lang);
  for (const name of lang.names ?? []) BY_NAME.set(name, lang);
}

export function languageById(id: string | undefined | null): IdeLanguage {
  return (id && BY_ID.get(id)) || PLAINTEXT_LANGUAGE;
}

/** The extension of a file name, lowercased, no dot (`main.py` → `py`). Files
 *  with no dot use the whole name lowercased (`Dockerfile` → `dockerfile`). */
export function fileExtension(fileName: string): string {
  const base = fileName.trim().split("/").pop() ?? fileName;
  const dot = base.lastIndexOf(".");
  return (dot > 0 ? base.slice(dot + 1) : base).toLowerCase();
}

// A copy kept beside the real file: `.env.example`, `default.conf.template`, `unit.service.in`.
const COPY_SUFFIXES = new Set(["example", "sample", "template", "tmpl", "dist", "bak", "orig", "in"]);
// Names that keep their language under any suffix: `Dockerfile.dev`, `Makefile.am`, `.env.local`.
const HEAD_NAMES = new Set(["dockerfile", "containerfile", "makefile", "gnumakefile", ".env"]);

/** The language a lowercased base name says it is, from the name alone. */
function languageOfName(base: string): IdeLanguage | undefined {
  const exact = BY_NAME.get(base);
  if (exact) return exact;
  const dot = base.lastIndexOf(".");
  if (dot > 0 && COPY_SUFFIXES.has(base.slice(dot + 1))) return languageOfName(base.slice(0, dot));
  // No dot, no extension: a page called "Java" or "Redis" is not a `.java` file.
  const byExtension = dot > 0 ? BY_EXT.get(base.slice(dot + 1)) : undefined;
  if (byExtension) return byExtension;
  const firstDot = base.indexOf(".", 1);
  const head = firstDot > 0 ? base.slice(0, firstDot) : base;
  if (HEAD_NAMES.has(head)) return BY_NAME.get(head);
  return /^\..*ignore$/.test(base) ? BY_ID.get("ignore") : undefined;
}

// The program a `#!` line names → the language of the script.
const INTERPRETERS: Record<string, string> = {
  sh: "shell", bash: "shell", zsh: "shell", dash: "shell", ksh: "shell", ash: "shell", bats: "bats",
  python: "python", node: "javascript", bun: "javascript", deno: "typescript", ruby: "ruby", perl: "perl", php: "php",
  lua: "lua", rscript: "r", pwsh: "powershell", make: "makefile", groovy: "groovy", swift: "swift", julia: "julia", tclsh: "tcl",
};

/** A script with no telling name says what it is on its first line: `#!/usr/bin/env python3`. */
function languageOfShebang(firstLine: string): IdeLanguage | undefined {
  if (!firstLine.startsWith("#!")) return undefined;
  const words = firstLine.slice(2).trim().split(/\s+/);
  const program = (word: string | undefined) => (word ?? "").split("/").pop() ?? "";
  const named = program(words[0]) === "env" ? words.slice(1).find((word) => !word.startsWith("-") && !word.includes("=")) : words[0];
  return BY_ID.get(INTERPRETERS[program(named).toLowerCase().replace(/[\d.]+$/, "")] ?? "");
}

const baseName = (fileName: string): string => (fileName.trim().split("/").pop() ?? fileName).toLowerCase();

/** True when the name is one of a language we know. Plain-text extensions count: `notes.txt`
 *  stays a text file, only names that say nothing ("My notes", "Meeting 10.18") are not code files. */
export function isCodeFileName(name: string): boolean {
  return languageOfName(baseName(name)) !== undefined || PLAINTEXT_LANGUAGE.extensions.includes(fileExtension(name));
}

/** Resolve a file to its language: by its name, else by the `#!` line it starts with when the
 *  caller has the text, else plaintext. */
export function languageForFileName(fileName: string, firstLine = ""): IdeLanguage {
  return languageOfName(baseName(fileName)) ?? languageOfShebang(firstLine) ?? PLAINTEXT_LANGUAGE;
}

const TAB_LANGUAGES = new Set(["c", "go", "gomod", "makefile"]);

/** Make needs a real tab before every recipe line, gofmt writes tabs, and 42's norm
 *  indents C with tabs: a new or unindented file of these kinds indents with tabs.
 *  A file that is already indented keeps what its content shows (the editor detects it). */
export function indentsWithTabs(fileName: string): boolean {
  return TAB_LANGUAGES.has(languageForFileName(fileName).id);
}
