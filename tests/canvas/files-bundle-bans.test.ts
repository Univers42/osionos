// The desktop files edition serves the editor page's build at app://files (ruling 2026-12-11 local
// folders, LF7): its module graph, page and workers, must not reach the page store, the API
// client, the services or any AI code. The build itself is the check, so this test runs it.
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { build, type Rollup } from "vite";

import { bannedEditorModules } from "../../vite.editor.config.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));

test("every folder LF7 bans is caught by the files bundle's check", () => {
  const banned = [
    "src/store/pagesStore.ts",
    "src/shared/api/client.ts",
    "src/services/socket.ts",
    "services/osionos-ai/src/server.ts",
    "src/features/ai/model/chat.ts",
    "src/features/settings/ai/AiPanel.tsx",
    "src/features/page-file/model/frontMatter.ts",
    "src/entities/page/model.ts",
    "packages/osionos-ui/src/glass/vendor/runtime.ts",
  ].map((rel) => `${root}${rel}`);
  assert.deepEqual(bannedEditorModules(banned), banned);
  const allowed = [`${root}src/features/ide/ui/WorkspaceExplorer.tsx`, `${root}src/editor-client/main.tsx`];
  assert.deepEqual(bannedEditorModules(allowed), []);
});

test("the real files bundle's module graph imports nothing LF7 bans", { timeout: 600_000 }, async () => {
  // The config's own plugins fail this build on a banned page or worker module; the assertions
  // below re-check the page graph so a plugin that stopped running cannot pass it silently.
  const output = await build({
    configFile: `${root}vite.editor.config.ts`,
    logLevel: "error",
    build: { write: false },
  }) as Rollup.RollupOutput;
  const moduleIds = output.output.flatMap((item) => (item.type === "chunk" ? item.moduleIds : []));
  assert.ok(moduleIds.some((id) => id.includes("/src/editor-client/main.tsx")), "the graph is the editor page's");
  assert.ok(moduleIds.some((id) => id.includes("/src/editor-client/desktopFsClient")), "the files client is in the graph");
  assert.deepEqual(bannedEditorModules(moduleIds), []);
});
