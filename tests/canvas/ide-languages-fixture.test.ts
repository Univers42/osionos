/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ide-languages-fixture.test.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { fileExtension, indentsWithTabs, isCodeFileName, languageForFileName } from "../../src/features/ide/model/ideLanguages.ts";

// FI-1 (file-icons ruling 2026-12-15): the language map is persisted data (codeFile.ts,
// pageStoreFacade.ts, pageFileFacadeOps.ts write languageForFileName(..).id into blocks, and
// isCodeFileName decides page-vs-code for a new name). This fixture was captured from the
// registry BEFORE the file-kinds registry existed and must stay green, unchanged, forever:
// a diff here means the icon work started deciding languages. 515 names + 28 shebang cases.
// [name, languageId, monacoId, isCodeFileName, fileExtension, indentsWithTabs]
const FIXTURE: readonly (readonly [string, string, string, boolean, string, boolean])[] = [
  ["sample.py", "python", "python", true, "py", false], ["sample.pyw", "python", "python", true, "pyw", false], ["sample.pyi", "python", "python", true, "pyi", false],
  ["sample.c", "c", "c", true, "c", true], ["sample.h", "c", "c", true, "h", true], ["sample.cpp", "cpp", "cpp", true, "cpp", false],
  ["sample.cc", "cpp", "cpp", true, "cc", false], ["sample.cxx", "cpp", "cpp", true, "cxx", false], ["sample.hpp", "cpp", "cpp", true, "hpp", false],
  ["sample.hh", "cpp", "cpp", true, "hh", false], ["sample.hxx", "cpp", "cpp", true, "hxx", false], ["sample.h++", "cpp", "cpp", true, "h++", false],
  ["sample.ipp", "cpp", "cpp", true, "ipp", false], ["sample.tpp", "cpp", "cpp", true, "tpp", false], ["sample.inl", "cpp", "cpp", true, "inl", false],
  ["sample.java", "java", "java", true, "java", false], ["sample.js", "javascript", "javascript", true, "js", false], ["sample.mjs", "javascript", "javascript", true, "mjs", false],
  ["sample.cjs", "javascript", "javascript", true, "cjs", false], ["sample.jsx", "javascript", "javascript", true, "jsx", false], ["sample.ts", "typescript", "typescript", true, "ts", false],
  ["sample.tsx", "typescript", "typescript", true, "tsx", false], ["sample.mts", "typescript", "typescript", true, "mts", false], ["sample.cts", "typescript", "typescript", true, "cts", false],
  ["sample.rs", "rust", "rust", true, "rs", false], ["sample.go", "go", "go", true, "go", true], ["sample.php", "php", "php", true, "php", false],
  ["sample.sql", "sql", "sql", true, "sql", false], ["sample.html", "html", "html", true, "html", false], ["sample.htm", "html", "html", true, "htm", false],
  ["sample.xhtml", "html", "html", true, "xhtml", false], ["sample.css", "css", "css", true, "css", false], ["sample.scss", "scss", "scss", true, "scss", false],
  ["sample.sass", "scss", "scss", true, "sass", false], ["sample.less", "less", "less", true, "less", false], ["sample.json", "json", "json", true, "json", false],
  ["sample.jsonc", "json", "json", true, "jsonc", false], ["sample.json5", "json", "json", true, "json5", false], ["sample.webmanifest", "json", "json", true, "webmanifest", false],
  [".babelrc", "json", "json", true, ".babelrc", false], [".eslintrc", "json", "json", true, ".eslintrc", false], [".prettierrc", "json", "json", true, ".prettierrc", false],
  ["sample.md", "markdown", "markdown", true, "md", false], ["sample.markdown", "markdown", "markdown", true, "markdown", false], ["sample.mdx", "markdown", "markdown", true, "mdx", false],
  ["sample.omd", "markdown", "markdown", true, "omd", false], ["sample.xmd", "markdown", "markdown", true, "xmd", false], ["sample.mdc", "markdown", "markdown", true, "mdc", false],
  ["sample.mdown", "markdown", "markdown", true, "mdown", false], ["sample.mkd", "markdown", "markdown", true, "mkd", false], ["sample.xml", "xml", "xml", true, "xml", false],
  ["sample.svg", "xml", "xml", true, "svg", false], ["sample.xsl", "xml", "xml", true, "xsl", false], ["sample.xslt", "xml", "xml", true, "xslt", false],
  ["sample.xsd", "xml", "xml", true, "xsd", false], ["sample.dtd", "xml", "xml", true, "dtd", false], ["sample.plist", "xml", "xml", true, "plist", false],
  ["sample.xaml", "xml", "xml", true, "xaml", false], ["sample.csproj", "xml", "xml", true, "csproj", false], ["sample.props", "xml", "xml", true, "props", false],
  ["sample.targets", "xml", "xml", true, "targets", false], ["sample.yml", "yaml", "yaml", true, "yml", false], ["sample.yaml", "yaml", "yaml", true, "yaml", false],
  [".clang-format", "yaml", "yaml", true, ".clang-format", false], [".clang-tidy", "yaml", "yaml", true, ".clang-tidy", false], ["sample.sh", "shell", "shell", true, "sh", false],
  ["sample.bash", "shell", "shell", true, "bash", false], ["sample.zsh", "shell", "shell", true, "zsh", false], ["sample.ksh", "shell", "shell", true, "ksh", false],
  ["sample.command", "shell", "shell", true, "command", false], [".bashrc", "shell", "shell", true, ".bashrc", false], [".bash_profile", "shell", "shell", true, ".bash_profile", false],
  [".bash_aliases", "shell", "shell", true, ".bash_aliases", false], [".profile", "shell", "shell", true, ".profile", false], [".zshrc", "shell", "shell", true, ".zshrc", false],
  [".zshenv", "shell", "shell", true, ".zshenv", false], [".zprofile", "shell", "shell", true, ".zprofile", false], [".envrc", "shell", "shell", true, ".envrc", false],
  ["sample.rb", "ruby", "ruby", true, "rb", false], ["sample.rake", "ruby", "ruby", true, "rake", false], ["sample.gemspec", "ruby", "ruby", true, "gemspec", false],
  ["gemfile", "ruby", "ruby", true, "gemfile", false], ["rakefile", "ruby", "ruby", true, "rakefile", false], ["vagrantfile", "ruby", "ruby", true, "vagrantfile", false],
  ["brewfile", "ruby", "ruby", true, "brewfile", false], ["podfile", "ruby", "ruby", true, "podfile", false], ["sample.lua", "lua", "lua", true, "lua", false],
  ["sample.pl", "perl", "perl", true, "pl", false], ["sample.pm", "perl", "perl", true, "pm", false], ["sample.r", "r", "r", true, "r", false],
  ["sample.hs", "haskell", "haskell", true, "hs", false], ["sample.clj", "clojure", "clojure", true, "clj", false], ["sample.cljs", "clojure", "clojure", true, "cljs", false],
  ["sample.cljc", "clojure", "clojure", true, "cljc", false], ["sample.edn", "clojure", "clojure", true, "edn", false], ["sample.swift", "swift", "swift", true, "swift", false],
  ["sample.cs", "csharp", "csharp", true, "cs", false], ["sample.csx", "csharp", "csharp", true, "csx", false], ["sample.cake", "csharp", "csharp", true, "cake", false],
  ["sample.kt", "kotlin", "kotlin", true, "kt", false], ["sample.kts", "kotlin", "kotlin", true, "kts", false], ["sample.scala", "scala", "scala", true, "scala", false],
  ["sample.sc", "scala", "scala", true, "sc", false], ["sample.sbt", "scala", "scala", true, "sbt", false], ["sample.m", "objectivec", "objective-c", true, "m", false],
  ["sample.mm", "objectivec", "objective-c", true, "mm", false], ["sample.dart", "dart", "dart", true, "dart", false], ["sample.jl", "julia", "julia", true, "jl", false],
  ["sample.erl", "erlang", "erlang", true, "erl", false], ["sample.hrl", "erlang", "erlang", true, "hrl", false], ["sample.groovy", "groovy", "groovy", true, "groovy", false],
  ["sample.gradle", "groovy", "groovy", true, "gradle", false], ["jenkinsfile", "groovy", "groovy", true, "jenkinsfile", false], ["sample.ps1", "powershell", "powershell", true, "ps1", false],
  ["sample.psm1", "powershell", "powershell", true, "psm1", false], ["sample.psd1", "powershell", "powershell", true, "psd1", false], ["sample.toml", "toml", "toml", true, "toml", false],
  ["cargo.lock", "toml", "toml", true, "lock", false], ["poetry.lock", "toml", "toml", true, "lock", false], ["uv.lock", "toml", "toml", true, "lock", false],
  ["pipfile", "toml", "toml", true, "pipfile", false], ["sample.dockerfile", "dockerfile", "dockerfile", true, "dockerfile", false], ["sample.containerfile", "dockerfile", "dockerfile", true, "containerfile", false],
  ["dockerfile", "dockerfile", "dockerfile", true, "dockerfile", false], ["containerfile", "dockerfile", "dockerfile", true, "containerfile", false], ["go.mod", "gomod", "go", true, "mod", true],
  ["go.work", "gomod", "go", true, "work", true], ["sample.bats", "bats", "shell", true, "bats", false], ["sample.jsonl", "jsonl", "json", true, "jsonl", false],
  ["sample.ndjson", "jsonl", "json", true, "ndjson", false], ["sample.vue", "vue", "html", true, "vue", false], ["sample.svelte", "svelte", "html", true, "svelte", false],
  ["sample.astro", "astro", "html", true, "astro", false], ["sample.mk", "makefile", "makefile", true, "mk", true], ["sample.mak", "makefile", "makefile", true, "mak", true],
  ["sample.make", "makefile", "makefile", true, "make", true], ["makefile", "makefile", "makefile", true, "makefile", true], ["gnumakefile", "makefile", "makefile", true, "gnumakefile", true],
  ["sample.tf", "hcl", "hcl", true, "tf", false], ["sample.tfvars", "hcl", "hcl", true, "tfvars", false], ["sample.hcl", "hcl", "hcl", true, "hcl", false],
  ["sample.ini", "ini", "ini", true, "ini", false], ["sample.cfg", "ini", "ini", true, "cfg", false], ["sample.properties", "ini", "ini", true, "properties", false],
  ["sample.service", "ini", "ini", true, "service", false], ["sample.timer", "ini", "ini", true, "timer", false], ["sample.socket", "ini", "ini", true, "socket", false],
  ["sample.mount", "ini", "ini", true, "mount", false], ["sample.desktop", "ini", "ini", true, "desktop", false], [".editorconfig", "ini", "ini", true, ".editorconfig", false],
  [".gitconfig", "ini", "ini", true, ".gitconfig", false], [".gitmodules", "ini", "ini", true, ".gitmodules", false], [".gitattributes", "ini", "ini", true, ".gitattributes", false],
  [".npmrc", "ini", "ini", true, ".npmrc", false], [".shellcheckrc", "ini", "ini", true, ".shellcheckrc", false], [".pylintrc", "ini", "ini", true, ".pylintrc", false],
  [".flake8", "ini", "ini", true, ".flake8", false], ["sample.conf", "conf", "conf", true, "conf", false], ["sample.cnf", "conf", "conf", true, "cnf", false],
  ["sample.nginx", "conf", "conf", true, "nginx", false], [".htaccess", "conf", "conf", true, ".htaccess", false], ["sample.env", "dotenv", "dotenv", true, "env", false],
  [".env", "dotenv", "dotenv", true, ".env", false], ["sample.gitignore", "ignore", "ignore", true, "gitignore", false], ["sample.dockerignore", "ignore", "ignore", true, "dockerignore", false],
  ["sample.diff", "diff", "diff", true, "diff", false], ["sample.patch", "diff", "diff", true, "patch", false], ["sample.proto", "proto", "proto", true, "proto", false],
  ["sample.graphql", "graphql", "graphql", true, "graphql", false], ["sample.gql", "graphql", "graphql", true, "gql", false], ["sample.bicep", "bicep", "bicep", true, "bicep", false],
  ["sample.azcli", "azcli", "azcli", true, "azcli", false], ["sample.bat", "bat", "bat", true, "bat", false], ["sample.cmd", "bat", "bat", true, "cmd", false],
  ["sample.pgsql", "pgsql", "pgsql", true, "pgsql", false], ["sample.psql", "pgsql", "pgsql", true, "psql", false], ["sample.mysql", "mysql", "mysql", true, "mysql", false],
  ["sample.redis", "redis", "redis", true, "redis", false], ["sample.cypher", "cypher", "cypher", true, "cypher", false], ["sample.cyp", "cypher", "cypher", true, "cyp", false],
  ["sample.rq", "sparql", "sparql", true, "rq", false], ["sample.dax", "msdax", "msdax", true, "dax", false], ["sample.msdax", "msdax", "msdax", true, "msdax", false],
  ["sample.pq", "powerquery", "powerquery", true, "pq", false], ["sample.pqm", "powerquery", "powerquery", true, "pqm", false], ["sample.s", "asm", "asm", true, "s", false],
  ["sample.asm", "asm", "asm", true, "asm", false], ["sample.nasm", "asm", "asm", true, "nasm", false], ["sample.ex", "elixir", "elixir", true, "ex", false],
  ["sample.exs", "elixir", "elixir", true, "exs", false], ["sample.fs", "fsharp", "fsharp", true, "fs", false], ["sample.fsi", "fsharp", "fsharp", true, "fsi", false],
  ["sample.fsx", "fsharp", "fsharp", true, "fsx", false], ["sample.ml", "fsharp", "fsharp", true, "ml", false], ["sample.mli", "fsharp", "fsharp", true, "mli", false],
  ["sample.pas", "pascal", "pascal", true, "pas", false], ["sample.pp", "pascal", "pascal", true, "pp", false], ["sample.p", "pascal", "pascal", true, "p", false],
  ["sample.scm", "scheme", "scheme", true, "scm", false], ["sample.ss", "scheme", "scheme", true, "ss", false], ["sample.rkt", "scheme", "scheme", true, "rkt", false],
  ["sample.tcl", "tcl", "tcl", true, "tcl", false], ["sample.vb", "vb", "vb", true, "vb", false], ["sample.coffee", "coffeescript", "coffeescript", true, "coffee", false],
  ["sample.sol", "sol", "sol", true, "sol", false], ["sample.wgsl", "wgsl", "wgsl", true, "wgsl", false], ["sample.sv", "systemverilog", "systemverilog", true, "sv", false],
  ["sample.svh", "systemverilog", "systemverilog", true, "svh", false], ["sample.v", "verilog", "verilog", true, "v", false], ["sample.vh", "verilog", "verilog", true, "vh", false],
  ["sample.abap", "abap", "abap", true, "abap", false], ["sample.cls", "apex", "apex", true, "cls", false], ["sample.qs", "qsharp", "qsharp", true, "qs", false],
  ["sample.tsp", "typespec", "typespec", true, "tsp", false], ["sample.st", "st", "st", true, "st", false], ["sample.iecst", "st", "st", true, "iecst", false],
  ["sample.sb", "sb", "sb", true, "sb", false], ["sample.m3", "m3", "m3", true, "m3", false], ["sample.i3", "m3", "m3", true, "i3", false],
  ["sample.mg", "m3", "m3", true, "mg", false], ["sample.ig", "m3", "m3", true, "ig", false], ["sample.ecl", "ecl", "ecl", true, "ecl", false],
  ["sample.flow", "flow9", "flow9", true, "flow", false], ["sample.lex", "lexon", "lexon", true, "lex", false], ["sample.pla", "pla", "pla", true, "pla", false],
  ["sample.dats", "postiats", "postiats", true, "dats", false], ["sample.sats", "postiats", "postiats", true, "sats", false], ["sample.hats", "postiats", "postiats", true, "hats", false],
  ["sample.mligo", "cameligo", "cameligo", true, "mligo", false], ["sample.ligo", "pascaligo", "pascaligo", true, "ligo", false], ["sample.aes", "aes", "aes", true, "aes", false],
  ["sample.csp", "csp", "csp", true, "csp", false], ["sample.hbs", "handlebars", "handlebars", true, "hbs", false], ["sample.handlebars", "handlebars", "handlebars", true, "handlebars", false],
  ["sample.pug", "pug", "pug", true, "pug", false], ["sample.jade", "pug", "pug", true, "jade", false], ["sample.twig", "twig", "twig", true, "twig", false],
  ["sample.liquid", "liquid", "liquid", true, "liquid", false], ["sample.cshtml", "razor", "razor", true, "cshtml", false], ["sample.ftl", "freemarker2", "freemarker2", true, "ftl", false],
  ["sample.ftlh", "freemarker2", "freemarker2", true, "ftlh", false], ["sample.ftlx", "freemarker2", "freemarker2", true, "ftlx", false], ["sample.rst", "restructuredtext", "restructuredtext", true, "rst", false],
  ["sample.txt", "plaintext", "plaintext", true, "txt", false], ["sample.text", "plaintext", "plaintext", true, "text", false], ["sample.log", "plaintext", "plaintext", true, "log", false],
  ["Q3.pdf", "plaintext", "plaintext", false, "pdf", false], ["Meeting 10.18", "plaintext", "plaintext", false, "18", false], ["My notes", "plaintext", "plaintext", false, "my notes", false],
  ["Java", "plaintext", "plaintext", false, "java", false], ["Redis", "plaintext", "plaintext", false, "redis", false], ["README", "plaintext", "plaintext", false, "readme", false],
  ["LICENSE", "plaintext", "plaintext", false, "license", false], ["CHANGELOG", "plaintext", "plaintext", false, "changelog", false], ["Makefile", "makefile", "makefile", true, "makefile", true],
  ["GNUMakefile", "makefile", "makefile", true, "gnumakefile", true], ["Dockerfile", "dockerfile", "dockerfile", true, "dockerfile", false], ["dockerfile.dev", "dockerfile", "dockerfile", true, "dev", false],
  ["Dockerfile.prod", "dockerfile", "dockerfile", true, "prod", false], ["Containerfile", "dockerfile", "dockerfile", true, "containerfile", false], [".env.local", "dotenv", "dotenv", true, "local", false],
  [".env.example", "dotenv", "dotenv", true, "example", false], [".env.production.local", "dotenv", "dotenv", true, "local", false], ["default.conf.template", "conf", "conf", true, "template", false],
  ["unit.service.in", "ini", "ini", true, "in", false], [".gitignore", "ignore", "ignore", true, ".gitignore", false], [".dockerignore", "ignore", "ignore", true, ".dockerignore", false],
  ["foo.ignore", "plaintext", "plaintext", false, "ignore", false], [".myignore", "ignore", "ignore", true, ".myignore", false], ["Cargo.lock", "toml", "toml", true, "lock", false],
  ["Pipfile", "toml", "toml", true, "pipfile", false], ["Gemfile", "ruby", "ruby", true, "gemfile", false], ["Rakefile", "ruby", "ruby", true, "rakefile", false],
  ["Jenkinsfile", "groovy", "groovy", true, "jenkinsfile", false], ["Vagrantfile", "ruby", "ruby", true, "vagrantfile", false], ["Brewfile", "ruby", "ruby", true, "brewfile", false],
  ["Podfile", "ruby", "ruby", true, "podfile", false], ["main.d.ts", "typescript", "typescript", true, "ts", false], ["app.test.tsx", "typescript", "typescript", true, "tsx", false],
  ["lib.spec.js", "javascript", "javascript", true, "js", false], ["archive.tar.gz", "plaintext", "plaintext", false, "gz", false], ["notes.txt", "plaintext", "plaintext", true, "txt", false],
  ["log.LOG", "plaintext", "plaintext", true, "log", false], ["a.b.c.py", "python", "python", true, "py", false], ["noext", "plaintext", "plaintext", false, "noext", false],
  ["", "plaintext", "plaintext", false, "", false], ["  spaced.ts  ", "typescript", "typescript", true, "ts", false], ["dir/sub/file.rs", "rust", "rust", true, "rs", false],
  ["/abs/path/Main.java", "java", "java", true, "java", false], ["UPPER.TS", "typescript", "typescript", true, "ts", false], ["MiXeD.JsOn", "json", "json", true, "json", false],
  [".hidden", "plaintext", "plaintext", false, ".hidden", false], ["..double", "plaintext", "plaintext", false, "double", false], ["trailing.", "plaintext", "plaintext", false, "", false],
  [".dotfile.", "plaintext", "plaintext", false, "", false], ["x.", "plaintext", "plaintext", false, "", false], ["file.bak", "plaintext", "plaintext", false, "bak", false],
  ["file.orig", "plaintext", "plaintext", false, "orig", false], ["script", "plaintext", "plaintext", false, "script", false], ["run.command", "shell", "shell", true, "command", false],
  ["test.bats", "bats", "shell", true, "bats", false], ["data.jsonl", "jsonl", "json", true, "jsonl", false], ["page.omd", "markdown", "markdown", true, "omd", false],
  ["doc.mdx", "markdown", "markdown", true, "mdx", false], ["comp.vue", "vue", "html", true, "vue", false], ["comp.svelte", "svelte", "html", true, "svelte", false],
  ["site.astro", "astro", "html", true, "astro", false], ["styles.scss", "scss", "scss", true, "scss", false], ["styles.sass", "scss", "scss", true, "sass", false],
  ["theme.less", "less", "less", true, "less", false], ["page.cshtml", "razor", "razor", true, "cshtml", false], ["view.razor", "plaintext", "plaintext", false, "razor", false],
  ["query.graphql", "graphql", "graphql", true, "graphql", false], ["schema.proto", "proto", "proto", true, "proto", false], ["infra.tf", "hcl", "hcl", true, "tf", false],
  ["main.bicep", "bicep", "bicep", true, "bicep", false], ["deploy.yaml", "yaml", "yaml", true, "yaml", false], ["config.toml", "toml", "toml", true, "toml", false],
  ["settings.ini", "ini", "ini", true, "ini", false], ["app.cfg", "ini", "ini", true, "cfg", false], ["svc.service", "ini", "ini", true, "service", false],
  ["x.desktop", "ini", "ini", true, "desktop", false], ["font.plist", "xml", "xml", true, "plist", false], ["proj.csproj", "xml", "xml", true, "csproj", false],
  ["build.props", "xml", "xml", true, "props", false], ["t.targets", "xml", "xml", true, "targets", false], ["sheet.xaml", "xml", "xml", true, "xaml", false],
  ["vec.svg", "xml", "xml", true, "svg", false], ["doc.xml", "xml", "xml", true, "xml", false], ["map.xsl", "xml", "xml", true, "xsl", false],
  ["valid.xsd", "xml", "xml", true, "xsd", false], ["old.dtd", "xml", "xml", true, "dtd", false], ["transform.xslt", "xml", "xml", true, "xslt", false],
  ["web.webmanifest", "json", "json", true, "webmanifest", false], ["lock.json5", "json", "json", true, "json5", false], ["conf.jsonc", "json", "json", true, "jsonc", false],
  ["notes.md", "markdown", "markdown", true, "md", false], ["read.markdown", "markdown", "markdown", true, "markdown", false], ["w.mkd", "markdown", "markdown", true, "mkd", false],
  ["z.mdown", "markdown", "markdown", true, "mdown", false], ["q.mdc", "markdown", "markdown", true, "mdc", false], ["e.xmd", "markdown", "markdown", true, "xmd", false],
  ["r.omd", "markdown", "markdown", true, "omd", false], ["code.c", "c", "c", true, "c", true], ["head.h", "c", "c", true, "h", true],
  ["impl.cpp", "cpp", "cpp", true, "cpp", false], ["impl.cc", "cpp", "cpp", true, "cc", false], ["impl.cxx", "cpp", "cpp", true, "cxx", false],
  ["head.hpp", "cpp", "cpp", true, "hpp", false], ["head.hh", "cpp", "cpp", true, "hh", false], ["head.hxx", "cpp", "cpp", true, "hxx", false],
  ["head.h++", "cpp", "cpp", true, "h++", false], ["tpl.ipp", "cpp", "cpp", true, "ipp", false], ["tpl.tpp", "cpp", "cpp", true, "tpp", false],
  ["inline.inl", "cpp", "cpp", true, "inl", false], ["Main.java", "java", "java", true, "java", false], ["app.js", "javascript", "javascript", true, "js", false],
  ["app.mjs", "javascript", "javascript", true, "mjs", false], ["app.cjs", "javascript", "javascript", true, "cjs", false], ["comp.jsx", "javascript", "javascript", true, "jsx", false],
  ["app.ts", "typescript", "typescript", true, "ts", false], ["comp.tsx", "typescript", "typescript", true, "tsx", false], ["app.mts", "typescript", "typescript", true, "mts", false],
  ["app.cts", "typescript", "typescript", true, "cts", false], ["lib.rs", "rust", "rust", true, "rs", false], ["main.go", "go", "go", true, "go", true],
  ["index.php", "php", "php", true, "php", false], ["query.sql", "sql", "sql", true, "sql", false], ["page.html", "html", "html", true, "html", false],
  ["page.htm", "html", "html", true, "htm", false], ["page.xhtml", "html", "html", true, "xhtml", false], ["style.css", "css", "css", true, "css", false],
  ["mod.py", "python", "python", true, "py", false], ["mod.pyw", "python", "python", true, "pyw", false], ["stub.pyi", "python", "python", true, "pyi", false],
  ["gem.rb", "ruby", "ruby", true, "rb", false], ["task.rake", "ruby", "ruby", true, "rake", false], ["pkg.gemspec", "ruby", "ruby", true, "gemspec", false],
  ["mod.lua", "lua", "lua", true, "lua", false], ["mod.pl", "perl", "perl", true, "pl", false], ["mod.pm", "perl", "perl", true, "pm", false],
  ["stat.r", "r", "r", true, "r", false], ["mod.hs", "haskell", "haskell", true, "hs", false], ["mod.clj", "clojure", "clojure", true, "clj", false],
  ["mod.cljs", "clojure", "clojure", true, "cljs", false], ["mod.cljc", "clojure", "clojure", true, "cljc", false], ["data.edn", "clojure", "clojure", true, "edn", false],
  ["app.swift", "swift", "swift", true, "swift", false], ["mod.cs", "csharp", "csharp", true, "cs", false], ["mod.csx", "csharp", "csharp", true, "csx", false],
  ["build.cake", "csharp", "csharp", true, "cake", false], ["mod.kt", "kotlin", "kotlin", true, "kt", false], ["mod.kts", "kotlin", "kotlin", true, "kts", false],
  ["mod.scala", "scala", "scala", true, "scala", false], ["mod.sc", "scala", "scala", true, "sc", false], ["build.sbt", "scala", "scala", true, "sbt", false],
  ["mod.m", "objectivec", "objective-c", true, "m", false], ["mod.mm", "objectivec", "objective-c", true, "mm", false], ["main.dart", "dart", "dart", true, "dart", false],
  ["mod.jl", "julia", "julia", true, "jl", false], ["mod.erl", "erlang", "erlang", true, "erl", false], ["head.hrl", "erlang", "erlang", true, "hrl", false],
  ["mod.groovy", "groovy", "groovy", true, "groovy", false], ["build.gradle", "groovy", "groovy", true, "gradle", false], ["mod.ps1", "powershell", "powershell", true, "ps1", false],
  ["mod.psm1", "powershell", "powershell", true, "psm1", false], ["mod.psd1", "powershell", "powershell", true, "psd1", false], ["mod.sh", "shell", "shell", true, "sh", false],
  ["mod.bash", "shell", "shell", true, "bash", false], ["mod.zsh", "shell", "shell", true, "zsh", false], ["mod.ksh", "shell", "shell", true, "ksh", false],
  ["mod.ex", "elixir", "elixir", true, "ex", false], ["mod.exs", "elixir", "elixir", true, "exs", false], ["mod.fs", "fsharp", "fsharp", true, "fs", false],
  ["mod.fsi", "fsharp", "fsharp", true, "fsi", false], ["mod.fsx", "fsharp", "fsharp", true, "fsx", false], ["mod.ml", "fsharp", "fsharp", true, "ml", false],
  ["mod.mli", "fsharp", "fsharp", true, "mli", false], ["mod.pas", "pascal", "pascal", true, "pas", false], ["mod.pp", "pascal", "pascal", true, "pp", false],
  ["mod.p", "pascal", "pascal", true, "p", false], ["mod.scm", "scheme", "scheme", true, "scm", false], ["mod.ss", "scheme", "scheme", true, "ss", false],
  ["mod.rkt", "scheme", "scheme", true, "rkt", false], ["mod.tcl", "tcl", "tcl", true, "tcl", false], ["mod.vb", "vb", "vb", true, "vb", false],
  ["mod.coffee", "coffeescript", "coffeescript", true, "coffee", false], ["mod.sol", "sol", "sol", true, "sol", false], ["mod.wgsl", "wgsl", "wgsl", true, "wgsl", false],
  ["mod.sv", "systemverilog", "systemverilog", true, "sv", false], ["mod.svh", "systemverilog", "systemverilog", true, "svh", false], ["mod.v", "verilog", "verilog", true, "v", false],
  ["mod.vh", "verilog", "verilog", true, "vh", false], ["mod.abap", "abap", "abap", true, "abap", false], ["mod.cls", "apex", "apex", true, "cls", false],
  ["mod.qs", "qsharp", "qsharp", true, "qs", false], ["mod.tsp", "typespec", "typespec", true, "tsp", false], ["mod.st", "st", "st", true, "st", false],
  ["mod.iecst", "st", "st", true, "iecst", false], ["mod.sb", "sb", "sb", true, "sb", false], ["mod.m3", "m3", "m3", true, "m3", false],
  ["mod.i3", "m3", "m3", true, "i3", false], ["mod.mg", "m3", "m3", true, "mg", false], ["mod.ig", "m3", "m3", true, "ig", false],
  ["mod.ecl", "ecl", "ecl", true, "ecl", false], ["mod.flow", "flow9", "flow9", true, "flow", false], ["mod.lex", "lexon", "lexon", true, "lex", false],
  ["mod.pla", "pla", "pla", true, "pla", false], ["mod.dats", "postiats", "postiats", true, "dats", false], ["mod.sats", "postiats", "postiats", true, "sats", false],
  ["mod.hats", "postiats", "postiats", true, "hats", false], ["mod.mligo", "cameligo", "cameligo", true, "mligo", false], ["mod.ligo", "pascaligo", "pascaligo", true, "ligo", false],
  ["mod.aes", "aes", "aes", true, "aes", false], ["mod.csp", "csp", "csp", true, "csp", false], ["tpl.hbs", "handlebars", "handlebars", true, "hbs", false],
  ["tpl.handlebars", "handlebars", "handlebars", true, "handlebars", false], ["tpl.pug", "pug", "pug", true, "pug", false], ["tpl.jade", "pug", "pug", true, "jade", false],
  ["tpl.twig", "twig", "twig", true, "twig", false], ["tpl.liquid", "liquid", "liquid", true, "liquid", false], ["tpl.ftl", "freemarker2", "freemarker2", true, "ftl", false],
  ["tpl.ftlh", "freemarker2", "freemarker2", true, "ftlh", false], ["tpl.ftlx", "freemarker2", "freemarker2", true, "ftlx", false], ["doc.rst", "restructuredtext", "restructuredtext", true, "rst", false],
  ["mod.s", "asm", "asm", true, "s", false], ["mod.asm", "asm", "asm", true, "asm", false], ["mod.nasm", "asm", "asm", true, "nasm", false],
  ["mod.bat", "bat", "bat", true, "bat", false], ["mod.cmd", "bat", "bat", true, "cmd", false], ["mod.azcli", "azcli", "azcli", true, "azcli", false],
  ["q.pgsql", "pgsql", "pgsql", true, "pgsql", false], ["q.psql", "pgsql", "pgsql", true, "psql", false], ["q.mysql", "mysql", "mysql", true, "mysql", false],
  ["q.redis", "redis", "redis", true, "redis", false], ["q.cypher", "cypher", "cypher", true, "cypher", false], ["q.cyp", "cypher", "cypher", true, "cyp", false],
  ["q.rq", "sparql", "sparql", true, "rq", false], ["q.dax", "msdax", "msdax", true, "dax", false], ["q.msdax", "msdax", "msdax", true, "msdax", false],
  ["q.pq", "powerquery", "powerquery", true, "pq", false], ["q.pqm", "powerquery", "powerquery", true, "pqm", false], ["mod.bats", "bats", "shell", true, "bats", false],
  ["data.ndjson", "jsonl", "json", true, "ndjson", false], ["mod.mk", "makefile", "makefile", true, "mk", true], ["mod.mak", "makefile", "makefile", true, "mak", true],
  ["mod.make", "makefile", "makefile", true, "make", true], ["mod.tfvars", "hcl", "hcl", true, "tfvars", false], ["mod.hcl", "hcl", "hcl", true, "hcl", false],
  ["mod.nginx", "conf", "conf", true, "nginx", false], ["mod.cnf", "conf", "conf", true, "cnf", false], ["mod.conf", "conf", "conf", true, "conf", false],
  ["mod.properties", "ini", "ini", true, "properties", false], ["mod.timer", "ini", "ini", true, "timer", false], ["mod.socket", "ini", "ini", true, "socket", false],
  ["mod.mount", "ini", "ini", true, "mount", false], ["mod.gitignore", "ignore", "ignore", true, "gitignore", false], ["mod.dockerignore", "ignore", "ignore", true, "dockerignore", false],
  ["mod.diff", "diff", "diff", true, "diff", false], ["mod.patch", "diff", "diff", true, "patch", false], ["mod.gql", "graphql", "graphql", true, "gql", false],
  ["mod.env", "dotenv", "dotenv", true, "env", false], ["x.example", "plaintext", "plaintext", false, "example", false], ["x.sample", "plaintext", "plaintext", false, "sample", false],
  ["x.template", "plaintext", "plaintext", false, "template", false], ["x.tmpl", "plaintext", "plaintext", false, "tmpl", false], ["x.dist", "plaintext", "plaintext", false, "dist", false],
  ["x.in", "plaintext", "plaintext", false, "in", false], ["Makefile.am", "makefile", "makefile", true, "am", true], ["a.b/c/d.ts", "typescript", "typescript", true, "ts", false],
  ["C:\\win\\path\\file.py", "python", "python", true, "py", false], ["tab.c", "c", "c", true, "c", true], ["tab.go", "go", "go", true, "go", true],
  ["tab.mk", "makefile", "makefile", true, "mk", true], ["plain.go.mod", "plaintext", "plaintext", false, "mod", false],
];

// [name, firstLine, languageId]
const SHEBANGS: readonly (readonly [string, string, string])[] = [
  ["script", "#!/usr/bin/env python3", "python"], ["script", "#!/bin/bash", "shell"], ["script", "#!/usr/bin/env node", "javascript"],
  ["script", "#!/usr/bin/env bun", "javascript"], ["script", "#!/usr/bin/env deno", "typescript"], ["script", "#!/usr/bin/ruby", "ruby"],
  ["script", "#!/usr/bin/perl", "perl"], ["script", "#!/usr/bin/php", "php"], ["script", "#!/usr/bin/lua", "lua"],
  ["script", "#!/usr/bin/env Rscript", "r"], ["script", "#!/usr/bin/pwsh", "powershell"], ["script", "#!/usr/bin/make", "makefile"],
  ["script", "#!/usr/bin/groovy", "groovy"], ["script", "#!/usr/bin/swift", "swift"], ["script", "#!/usr/bin/julia", "julia"],
  ["script", "#!/usr/bin/tclsh", "tcl"], ["script", "#!/bin/sh", "shell"], ["script", "#!/bin/zsh", "shell"],
  ["script", "#!/bin/dash", "shell"], ["script", "#!/bin/ksh", "shell"], ["script", "#!/bin/ash", "shell"],
  ["script", "#!/usr/bin/bats", "bats"], ["script", "#!/usr/bin/env -S python3 -u", "python"], ["script", "#!/usr/bin/env FOO=1 python3", "python"],
  ["script", "#!python3.11", "python"], ["script", "no shebang", "plaintext"], ["script", "", "plaintext"],
  ["main.py", "#!/bin/bash", "python"],
];

test("FI-1: every language output for the 515-name fixture is unchanged", () => {
  for (const [name, id, monacoId, isCode, ext, tabs] of FIXTURE) {
    const lang = languageForFileName(name);
    assert.equal(lang.id, id, `language id of ${JSON.stringify(name)}`);
    assert.equal(lang.monacoId, monacoId, `monaco id of ${JSON.stringify(name)}`);
    assert.equal(isCodeFileName(name), isCode, `isCodeFileName(${JSON.stringify(name)})`);
    assert.equal(fileExtension(name), ext, `fileExtension(${JSON.stringify(name)})`);
    assert.equal(indentsWithTabs(name), tabs, `indentsWithTabs(${JSON.stringify(name)})`);
  }
});

test("FI-1: shebang resolution is unchanged (name still wins over the #! line)", () => {
  for (const [name, firstLine, id] of SHEBANGS) {
    assert.equal(languageForFileName(name, firstLine).id, id, `${JSON.stringify(name)} with ${JSON.stringify(firstLine)}`);
  }
});

test("FI-1: the fixture covers at least 300 names", () => {
  assert.ok(FIXTURE.length >= 300);
});
