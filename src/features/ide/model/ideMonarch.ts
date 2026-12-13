/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ideMonarch.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/09/19 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/09/19 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { languages } from "monaco-editor/editor";

// Monarch grammars for what Monaco ships no definition for (and JSON, see
// monacoLanguages.ts). Small on purpose: comments, strings, numbers and the
// handful of shapes that make each kind of file readable. They color the long
// tail, they do not parse it. One lazy chunk, fetched by monacoLanguages.ts the
// first time one of them is tokenized.
// Caveat: line-based patterns. A Makefile target that is only a `$(VAR)`, a
// continued line, or a removed diff line that itself starts with `-- ` takes
// the color of what it looks like, not of what it is; an assembly instruction
// that shares its line with a label stays plain.

export interface MonarchDefinition {
  conf: languages.LanguageConfiguration;
  language: languages.IMonarchLanguage;
}

const BRACKETS: languages.LanguageConfiguration["brackets"] = [["{", "}"], ["[", "]"], ["(", ")"]];
const PAIRS = [
  { open: "{", close: "}" }, { open: "[", close: "]" }, { open: "(", close: ")" }, { open: '"', close: '"', notIn: ["string"] },
];
const C_COMMENT: languages.IMonarchLanguageRule[] = [[/[^/*]+/, "comment"], [/\*\//, "comment", "@pop"], [/[/*]/, "comment"]];

const json: MonarchDefinition = {
  conf: { comments: { lineComment: "//", blockComment: ["/*", "*/"] }, brackets: BRACKETS, autoClosingPairs: PAIRS },
  language: {
    tokenizer: {
      root: [
        [/"(?:[^"\\]|\\.)*"(?=\s*:)/, "key"],
        [/"(?:[^"\\]|\\.)*"/, "string"],
        [/\b(?:true|false|null)\b/, "keyword"],
        [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number"],
        [/\/\/.*$/, "comment"],
        [/\/\*/, "comment", "@comment"],
        [/[{}[\]]/, "@brackets"],
        [/[,:]/, "delimiter"],
      ],
      comment: C_COMMENT,
    },
  },
};

const toml: MonarchDefinition = {
  conf: { comments: { lineComment: "#" }, brackets: BRACKETS, autoClosingPairs: PAIRS },
  language: {
    tokenizer: {
      root: [
        [/^\s*\[\[?[^\]]+\]\]?/, "type"],
        [/#.*$/, "comment"],
        [/^\s*[A-Za-z0-9_.-]+(?=\s*=)/, "key"],
        [/"""/, "string", "@mlDouble"],
        [/'''/, "string", "@mlSingle"],
        [/"(?:[^"\\]|\\.)*"/, "string"],
        [/'[^']*'/, "string"],
        [/\b(?:true|false)\b/, "keyword"],
        [/\d{4}-\d{2}-\d{2}(?:[Tt ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[Zz]|[+-]\d{2}:\d{2})?)?/, "number"],
        [/[+-]?(?:inf|nan)\b/, "number"],
        [/[+-]?(?:0x[0-9a-fA-F_]+|0o[0-7_]+|0b[01_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)/, "number"],
        [/[{}[\]]/, "@brackets"],
        [/[,=.]/, "delimiter"],
      ],
      mlDouble: [[/[^"]+/, "string"], [/"""/, "string", "@pop"], [/"/, "string"]],
      mlSingle: [[/[^']+/, "string"], [/'''/, "string", "@pop"], [/'/, "string"]],
    },
  },
};

const haskell: MonarchDefinition = {
  conf: { comments: { lineComment: "--", blockComment: ["{-", "-}"] }, brackets: BRACKETS, autoClosingPairs: PAIRS },
  language: {
    keywords: ["case", "class", "data", "default", "deriving", "do", "else", "foreign", "if", "import", "in", "infix", "infixl", "infixr", "instance", "let", "module", "newtype", "of", "then", "type", "where", "forall", "mdo", "family", "qualified", "hiding", "as"],
    tokenizer: {
      root: [
        [/--.*$/, "comment"],
        [/\{-/, "comment", "@comment"],
        [/"(?:[^"\\]|\\.)*"/, "string"],
        [/'(?:[^'\\]|\\.)'/, "string"],
        [/\b[A-Z][\w']*/, "type"],
        [/\b[a-z_][\w']*/, { cases: { "@keywords": "keyword", "@default": "identifier" } }],
        [/\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number"],
        [/[-+*/<>=:|&!$%^~.\\@?]+/, "operator"],
        [/[()[\]{}]/, "@brackets"],
        [/[,;`]/, "delimiter"],
      ],
      comment: [[/[^{-]+/, "comment"], [/\{-/, "comment", "@push"], [/-\}/, "comment", "@pop"], [/[{-]/, "comment"]],
    },
  },
};

const erlang: MonarchDefinition = {
  conf: { comments: { lineComment: "%" }, brackets: BRACKETS, autoClosingPairs: PAIRS },
  language: {
    keywords: ["after", "and", "andalso", "band", "begin", "bnot", "bor", "bsl", "bsr", "bxor", "case", "catch", "cond", "div", "end", "fun", "if", "let", "not", "of", "or", "orelse", "receive", "rem", "try", "when", "xor"],
    tokenizer: {
      root: [
        [/%.*$/, "comment"],
        [/"(?:[^"\\]|\\.)*"/, "string"],
        [/^-[a-z]+/, "keyword"],
        [/\b[A-Z_][\w@]*/, "variable"],
        [/\b[a-z][\w@]*(?=\()/, "entity.name.function"],
        [/\b[a-z][\w@]*/, { cases: { "@keywords": "keyword", "@default": "identifier" } }],
        [/'[^']*'/, "string"],
        [/\$./, "string"],
        [/\d+#[0-9a-zA-Z]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number"],
        [/[-+*/<>=:|&!?]+/, "operator"],
        [/[()[\]{}]/, "@brackets"],
        [/[,;.]/, "delimiter"],
      ],
    },
  },
};

const groovy: MonarchDefinition = {
  conf: { comments: { lineComment: "//", blockComment: ["/*", "*/"] }, brackets: BRACKETS, autoClosingPairs: [...PAIRS, { open: "'", close: "'", notIn: ["string"] }] },
  language: {
    keywords: ["abstract", "as", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const", "continue", "def", "default", "do", "double", "else", "enum", "extends", "final", "finally", "float", "for", "goto", "if", "implements", "import", "in", "instanceof", "int", "interface", "long", "native", "new", "package", "private", "protected", "public", "return", "short", "static", "strictfp", "super", "switch", "synchronized", "this", "throw", "throws", "trait", "transient", "try", "var", "void", "volatile", "while"],
    literals: ["true", "false", "null"],
    tokenizer: {
      root: [
        [/\/\/.*$/, "comment"],
        [/\/\*/, "comment", "@comment"],
        [/"""/, "string", "@tripleDouble"],
        [/'''/, "string", "@tripleSingle"],
        [/"(?:[^"\\]|\\.)*"/, "string"],
        [/'(?:[^'\\]|\\.)*'/, "string"],
        [/@[A-Za-z_]\w*/, "annotation"],
        [/\b[A-Z][\w$]*/, "type"],
        [/[a-z_$][\w$]*/, { cases: { "@keywords": "keyword", "@literals": "constant", "@default": "identifier" } }],
        [/0[xX][0-9a-fA-F_]+[lL]?|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?[fFdDlLgG]?/, "number"],
        [/[-+*/%<>=!&|^~?:.]+/, "operator"],
        [/[()[\]{}]/, "@brackets"],
        [/[,;]/, "delimiter"],
      ],
      comment: C_COMMENT,
      tripleDouble: [[/[^"]+/, "string"], [/"""/, "string", "@pop"], [/"/, "string"]],
      tripleSingle: [[/[^']+/, "string"], [/'''/, "string", "@pop"], [/'/, "string"]],
    },
  },
};

const HASH_COMMENT: languages.LanguageConfiguration = { comments: { lineComment: "#" }, brackets: BRACKETS, autoClosingPairs: PAIRS };
const QUOTED: languages.IMonarchLanguageRule[] = [[/"(?:[^"\\]|\\.)*"/, "string"], [/'(?:[^'\\]|\\.)*'/, "string"]];

const makefile: MonarchDefinition = {
  conf: HASH_COMMENT,
  language: {
    directives: ["include", "-include", "sinclude", "define", "endef", "ifeq", "ifneq", "ifdef", "ifndef", "else", "endif", "export", "unexport", "override", "private", "undefine", "vpath"],
    functions: ["subst", "patsubst", "strip", "findstring", "filter", "filter-out", "sort", "word", "wordlist", "words", "firstword", "lastword", "dir", "notdir", "suffix", "basename", "addsuffix", "addprefix", "join", "wildcard", "realpath", "abspath", "if", "or", "and", "foreach", "file", "call", "value", "eval", "origin", "flavor", "shell", "error", "warning", "info"],
    tokenizer: {
      root: [
        [/#.*$/, "comment"],
        [/^\.[A-Z_]+(?=\s*:)/, "keyword"],
        [/^[^\s:=#$]+(?:[ \t]+[^\s:=#$]+)*(?=\s*:(?!=))/, "entity.name.function"],
        [/^\s*[A-Za-z_][\w.-]*(?=\s*(?::{1,3}|[?+!])?=)/, "key"],
        [/^-?[a-z]+(?=\s|$)/, { cases: { "@directives": "keyword", "@default": "identifier" } }],
        [/(\$[({])([a-z-]+)(?=\s)/, ["variable", { cases: { "@functions": "predefined", "@default": "variable" } }]],
        [/\$[({][^)}\s$]+[)}]/, "variable"],
        [/\$\$?[@<^+?*%|\w]/, "variable"],
        ...QUOTED,
        [/[:?+!]?=|::?|[|;]/, "delimiter"],
      ],
    },
  },
};

// nginx, redis, postgres and the like: a directive and its arguments, or a key and its value.
const conf: MonarchDefinition = {
  conf: HASH_COMMENT,
  language: {
    switches: ["on", "off", "yes", "no", "true", "false", "none", "null"],
    tokenizer: {
      root: [
        [/#.*$/, "comment"],
        [/^\s*\[[^\]]+\]/, "type"],
        [/^\s*[A-Za-z_][\w.-]*(?=\s*[=:](?!\/))/, "key"],
        [/^\s*[A-Za-z_][\w.-]*/, "keyword"],
        [/\$\{?\w+\}?/, "variable"],
        ...QUOTED,
        [/[A-Za-z_][\w.-]*/, { cases: { "@switches": "constant", "@default": "" } }],
        [/\d[\w.]*/, "number"],
        [/[{}]/, "@brackets"],
        [/[;=:,]/, "delimiter"],
      ],
    },
  },
};

const dotenv: MonarchDefinition = {
  conf: HASH_COMMENT,
  language: {
    tokenizer: {
      root: [
        [/^\s*#.*$/, "comment"],
        [/\s#.*$/, "comment"],
        [/^(\s*export)(\s+)([A-Za-z_][\w.]*)(?=\s*=)/, ["keyword", "", "key"]],
        [/^\s*[A-Za-z_][\w.]*(?=\s*=)/, "key"],
        [/\$\{[^}]*\}|\$\w+/, "variable"],
        ...QUOTED,
        [/=/, "delimiter"],
      ],
    },
  },
};

const ignore: MonarchDefinition = {
  conf: { comments: { lineComment: "#" } },
  language: {
    tokenizer: {
      root: [[/^\s*#.*$/, "comment"], [/^!/, "keyword"], [/\*\*?|\?|\[[^\]]*\]/, "regexp"], [/\//, "delimiter"]],
    },
  },
};

const diff: MonarchDefinition = {
  conf: {},
  language: {
    tokenizer: {
      root: [
        [/^(?:diff|index|new file|deleted file|similarity|rename|old mode|new mode|Binary files|From|Date|Subject)\b.*$/, "meta"],
        [/^(?:\+\+\+|---)\s.*$/, "type"],
        // Monarch reads `@@` in a rule as one literal `@`, so the hunk mark is spelled as a class.
        [/^[@]{2}.*?[@]{2}/, "keyword"],
        [/^\+.*$/, "markup.inserted"],
        [/^-.*$/, "markup.deleted"],
      ],
    },
  },
};

// x86 (NASM and AT&T), ARM and MIPS share enough shape for one grammar: a label, a
// mnemonic or directive first on the line, registers, numbers, the three comment marks.
const asm: MonarchDefinition = {
  conf: { comments: { lineComment: ";" }, brackets: BRACKETS, autoClosingPairs: PAIRS },
  language: {
    ignoreCase: true,
    tokenizer: {
      root: [
        [/^\s*#\s*(?:include|define|undef|ifdef|ifndef|if|elif|else|endif)\b.*$/, "keyword"],
        [/^\s*#.*$/, "comment"],
        [/\s#\s.*$|;.*$|\/\/.*$/, "comment"],
        [/\/\*/, "comment", "@comment"],
        [/^\s*[A-Za-z_.$][\w.$@]*:/, "entity.name.function"],
        [/^\s*[.%]?[A-Za-z_][\w.]*(?=\s|$)/, "keyword"],
        [/[%$][a-z]\w*/, "variable.predefined"],
        [/[A-Za-z_.][\w.]*/, { cases: { "~(?:[re]?(?:ax|bx|cx|dx|si|di|sp|bp|ip)|[a-d][lh]|[sd]il|[sb]pl|r(?:[89]|1[0-5])[dwb]?|[c-gs]s|[xyz]mm\\d+|[rwx]\\d{1,2}|lr|pc|fp)": "variable.predefined", "@default": "" } }],
        [/[#$]?-?(?:0x[0-9a-f]+|0b[01]+|\d[0-9a-f]*h|\d+)\b/, "number"],
        ...QUOTED,
      ],
      comment: C_COMMENT,
    },
  },
};

export const MONARCH_DEFINITIONS: Record<string, MonarchDefinition> = { json, toml, haskell, erlang, groovy, makefile, conf, dotenv, ignore, diff, asm };
