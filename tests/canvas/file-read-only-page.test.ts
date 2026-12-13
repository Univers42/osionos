// A page whose file the desktop will not rewrite is read-only for its own owner (groot ADR 0100,
// LF43): the editor must not offer an edit the save would refuse.
import assert from "node:assert/strict";
import test from "node:test";

import type { PageEntry } from "../../src/entities/page/model/types.ts";
import { canEditPage, type PageAccessContext } from "../../src/shared/lib/auth/pageAccess.ts";

const OWNER = "b2b2b2b2-2222-4222-8222-b2b2b2b2b2b2";
const WORKSPACE = "c3c3c3c3-3333-4333-8333-c3c3c3c3c3c3";
const context: PageAccessContext = {
  userId: OWNER,
  workspaceIds: [WORKSPACE],
  privateWorkspaceIds: [WORKSPACE],
  sharedWorkspaceIds: [],
  memberAccess: { [WORKSPACE]: { role: "owner", permissions: ["*"] } },
};
const page = (extra: Partial<PageEntry>): PageEntry => ({ _id: "e1e1e1e1-1111-4111-8111-e1e1e1e1e1e1", title: "Notes", workspaceId: WORKSPACE, ownerId: OWNER, visibility: "private", ...extra }) as PageEntry;

test("the owner edits an ordinary page of a folder workspace", () => {
  assert.equal(canEditPage(page({}), context), true);
  assert.equal(canEditPage(page({ fileReadOnly: null }), context), true);
});

test("LF43: a page whose file would be rewritten differently is read-only, even for its owner", () => {
  assert.equal(canEditPage(page({ fileReadOnly: "lossy_file" }), context), false);
});
