// The app's TypeScript sources, for tests that hold a rule over every file: which files
// spell a name, which import a module.

import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/** Every .ts and .tsx file under `dir` (relative to the app root) that is not a test, a stylesheet folder or vendored. */
export function appSources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "node_modules" || name === "styles" || name === "notion-database-sys") return [];
    if (statSync(path).isDirectory()) return appSources(path);
    return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}
