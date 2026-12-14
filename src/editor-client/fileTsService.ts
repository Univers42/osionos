// The files frame's TS/JS language service (ruling 2026-12-14 workbench, U2). Loaded only through
// the TS_PROBLEMS_ON gate in fileLanguages.ts: Monaco's TS worker never idles out, so it stays off
// until hidden tabs park it (amendment 1, WB46–WB53).
import { javascriptDefaults, typescriptDefaults } from "monaco-editor/languages/features/typescript/register";
import { TS_COMPILER_OPTIONS, TS_DIAGNOSTICS_OPTIONS } from "./fileLanguageOptions";

for (const defaults of [typescriptDefaults, javascriptDefaults]) {
  defaults.setCompilerOptions(TS_COMPILER_OPTIONS);
  defaults.setDiagnosticsOptions(TS_DIAGNOSTICS_OPTIONS);
}
