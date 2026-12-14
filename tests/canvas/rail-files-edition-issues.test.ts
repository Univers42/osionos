/* ************************************************************************** */
/*  rail-files-edition-issues.test.ts — the files edition has no Issues (WB1)  */
/* ************************************************************************** */

// The api client decides the edition from Vite's env, which node does not have, so this file
// re-exports the real client with IS_LOCAL_FILES_EDITION forced on (a local export shadows `export *`).
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = nextResolve(specifier, context);
    if (!resolved.url.endsWith("/src/shared/api/client.ts")) return resolved;
    const code = `export * from ${JSON.stringify(`${resolved.url}?real`)}; export const IS_LOCAL_FILES_EDITION = true;`;
    return { url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true };
  },
});

const { RAIL_GROUPS } = await import("../../src/widgets/activity-rail/model/railItems.ts");
const itemOf = (id: string) => RAIL_GROUPS.flatMap((group) => group.items).find((item) => item.id === id);

test("the files edition offers no Issues: it files a GitHub issue on a server", () => {
  assert.equal(itemOf("conversations")?.isAvailable?.(), false, "the forced edition took");
  assert.equal(itemOf("issues")?.isAvailable?.(), false);
});

test("Problems, Source Control and Run stay in the files edition", () => {
  for (const id of ["problems", "scm", "run"]) assert.notEqual(itemOf(id)?.isAvailable?.(), false, id);
});
