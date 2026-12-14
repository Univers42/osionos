// MW20: main's own temps are `.osionos-<32 lowercase hex>.tmp` or `.part` (MW7), and a listing hides
// exactly that grammar. A user's own file that merely looks like it, such as `.notes.osionos-x.tmp`,
// is theirs and stays in the tree.
import assert from "node:assert/strict";
import test from "node:test";

import { createDiskProvider } from "../../src/features/ide/vfs/diskProvider.ts";
import type { NodeFsClient } from "../../src/features/ide/vfs/nodeFsClient.ts";
import { buildVPath } from "../../src/features/ide/vfs/vpath.ts";

const HEX = "0123456789abcdef0123456789abcdef";

function listingOf(names: readonly string[]): NodeFsClient {
  return {
    request: async (op) => (op === "list" ? { entries: names.map((name) => ({ name, kind: "file" })) } : { watch: 1 }),
    onWatch: () => () => undefined,
    onRootsChanged: () => () => undefined,
    close: () => undefined,
  };
}

test("a listing hides main's temp grammar and nothing that only resembles it", async () => {
  const hidden = [`.osionos-${HEX}.tmp`, `.osionos-${HEX}.part`, ".git"];
  const shown = [
    ".notes.osionos-x.tmp",
    `.osionos-${HEX.toUpperCase()}.tmp`,
    `.osionos-${HEX.slice(1)}.tmp`,
    `.osionos-${HEX}0.tmp`,
    `.osionos-${HEX}.bak`,
    `.osionos-${HEX}.tmp.txt`,
    `osionos-${HEX}.tmp`,
    `.notes.osionos-${HEX}.part`,
    "notes.md",
  ];
  const provider = createDiskProvider(listingOf([...hidden, ...shown]), "root-1");
  const entries = await provider.list(buildVPath("disk", "root-1", []));
  assert.deepEqual(entries.map((entry) => entry.name), shown);
});
