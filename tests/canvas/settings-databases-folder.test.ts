/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   settings-databases-folder.test.ts                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { ApiError } from "@osionos/http-gate";
import { folderAttachSummary, parseFolderAttach } from "@/features/settings/databases/databaseAttach";
import { folderAttachConflictReason } from "@/features/settings/databases/databasesApi";

const attached = ["one", "two", "three"].map((id) => ({ id, name: id, engine: "sqlite" as const }));
const skipped = [
  { name: "a.db", reason: "already_attached" as const },
  { name: "b.db", reason: "could_not_open" as const },
];

test("parseFolderAttach keeps valid SQLite attachments and skipped files", () => {
  assert.deepEqual(parseFolderAttach({ attached, skipped }), { attached, skipped });
  assert.deepEqual(parseFolderAttach({}), { attached: [], skipped: [] });
  assert.deepEqual(parseFolderAttach(null), { attached: [], skipped: [] });
});

test("parseFolderAttach drops invalid rows and gives unknown reasons a safe label", () => {
  assert.deepEqual(parseFolderAttach({
    attached: [{ id: "1", engine: "sqlite" }, { id: "2", name: "two", engine: "redis" }, null],
    skipped: [{ name: 7 }, { name: "x.db", reason: "unknown" }],
  }), { attached: [], skipped: [{ name: "x.db", reason: "could_not_open" }] });
});

test("folderAttachSummary distinguishes empty, singular and plural results", () => {
  assert.equal(folderAttachSummary({ attached: [], skipped: [] }), "No SQLite database was found in that folder.");
  assert.equal(folderAttachSummary({ attached: attached.slice(0, 1), skipped: [] }), "1 database attached.");
  assert.equal(folderAttachSummary({ attached, skipped: [] }), "3 databases attached.");
  assert.equal(folderAttachSummary({ attached, skipped }),
    "3 databases attached. 2 skipped: a.db (already attached), b.db (could not be opened).");
  assert.equal(folderAttachSummary({ attached: [], skipped: [{ name: "x.db", reason: "bad_name" }] }),
    "0 databases attached. 1 skipped: x.db (name not allowed).");
});

test("folderAttachSummary lists only the first five skipped names and counts the rest", () => {
  const files = Array.from("abcdefghi", (name) => ({ name, reason: "bad_name" as const }));
  assert.equal(folderAttachSummary({ attached, skipped: files }),
    "3 databases attached. 9 skipped: a (name not allowed), b (name not allowed), c (name not allowed), d (name not allowed), e (name not allowed) and 4 more.");
});

test("a 409 folder-dialog answer returns its one-line API reason", () => {
  const reason = folderAttachConflictReason(
    new ApiError("A dialog is already open.  The window is not focused.", 409, "dialog_open"),
  );
  assert.equal(reason, "A dialog is already open. The window is not focused.");
});
