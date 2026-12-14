// What the files edition's in-frame language services are allowed (ruling 2026-12-14 workbench,
// WB18/WB19). They see one open file at a time and nothing of the disk around it: no tsconfig, no
// node_modules, no schema store. Kept free of Monaco so the options are testable on their own.
import type * as Json from "monaco-editor/languages/features/json/register";
import type * as Ts from "monaco-editor/languages/features/typescript/register";

// The one gate for TS/JS Problems (amendment 1, WB53): Monaco's TS worker has no idle stop, so ten
// TS tabs measured 1162–1214 MiB package PSS (files smoke, 2026-12-14) before a tab hidden 30 s
// parked it (fileTsPark.ts, WB46–WB51). Off: .ts/.js report no Problems.
export const TS_PROBLEMS_ON = true;

// Caveat: 2307 (cannot find module) and 2792 (did you mean moduleResolution) are dropped because
// the worker cannot see the disk, so every import of a package or a sibling file would be one. That
// also hides a real typo in an import path, and a module that is truly missing; the Problems panel
// says so. A tsconfig- and disk-aware check is the local LSP option (design U2), behind U4's consent.
export const IGNORED_TS_CODES: readonly number[] = Object.freeze([2307, 2792]);

// Semantic checks stay on: lib.d.ts ships inside the worker, so they need nothing fetched. No
// extraLibs are ever set and Monaco has no type acquisition, so the TS worker asks for nothing.
// onlyVisible: a model is checked only while an editor shows it, so a parked frame (fileTsPark.ts)
// detaches its model and the worker restarts without re-checking it (WB56).
// Caveat: a detached model's markers are no longer re-checked; the park keeps them as they were
// and the app marks them stale ("not re-checked") until the tab is shown and checked again.
export const TS_DIAGNOSTICS_OPTIONS: Ts.DiagnosticsOptions = {
  onlyVisible: true,
  noSemanticValidation: false,
  noSyntaxValidation: false,
  diagnosticCodesToIgnore: [...IGNORED_TS_CODES],
};

// jsx 1 = Preserve: a .tsx with no tsconfig then parses JSX without asking for a react/jsx-runtime
// it cannot find (ReactJSX adds 2875 to every such file; tsc 5.7 on a sample .tsx, 2026-12-14).
// target/module 99 = ESNext, moduleResolution 2 = Node.
export const TS_COMPILER_OPTIONS: Ts.CompilerOptions = {
  allowJs: true,
  allowNonTsExtensions: true,
  jsx: 1,
  target: 99,
  module: 99,
  moduleResolution: 2,
};

// Comments are tolerated: tsconfig.json, jsconfig.json and .vscode/*.json carry them, and the
// worker cannot tell those from a strict .json by anything but the name.
export const JSON_OPTIONS: Json.DiagnosticsOptions = {
  validate: true,
  allowComments: true,
  enableSchemaRequest: false,
  schemas: [],
};
