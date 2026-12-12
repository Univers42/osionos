/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   library-media-rows.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// The sidebar Library's Media rows (track H2, HC14): every upload of the viewer is
// a row in an appended Media category, its id names the file, and the shipped tabs
// gain Media, Wikis, Apps, Code and Folders without moving the existing ones.

import assert from "node:assert/strict";
import test from "node:test";

import {
  LIB, LIBRARY_CATEGORIES, libraryRecords, mediaRowUrl, type LibrarySources,
} from "@/widgets/database-view/model/libraryDatabaseModel";
import { libraryViews } from "@/widgets/database-view/model/libraryViews";

const sources = (overrides: Partial<LibrarySources> = {}): LibrarySources => ({
  pages: [], recents: [], favoriteIds: [], databases: [], skills: [], agents: [], commands: [], media: [], botFiles: [],
  ownerNames: new Map(), userId: "me", privateWorkspaceIds: new Set(["mine"]), ...overrides,
});

const PHOTO = { url: "/api/media/uploads/me/aa.png", name: "cat.png", kind: "image" as const, createdAt: "2026-12-01T00:00:00.000Z" };
const NOTES = { url: "/api/media/uploads/me/bb.pdf", name: "notes.pdf", kind: "file" as const, createdAt: null };

test("Media is appended to the categories, so no existing option changes colour", () => {
  assert.deepEqual(LIBRARY_CATEGORIES.slice(0, 14), [
    "Page", "Folder", "Template", "Database", "Skill", "Agent", "Wiki", "App", "Code", "Home",
    "Command", "Rule", "Hook", "Doc",
  ]);
  assert.equal(LIBRARY_CATEGORIES[14], "Media");
  assert.deepEqual(LIBRARY_CATEGORIES.slice(15), ["Notes", "Style", "Permissions", "Table"], "later kinds come after Media");
});

test("each upload is a private, user-scope Media row named and iconed by its kind", () => {
  const records = libraryRecords(sources({ media: [PHOTO, NOTES] }));
  const photo = records[`media:${PHOTO.url}`];
  assert.ok(photo);
  assert.equal(photo.icon, "🖼️");
  assert.equal(photo.properties[LIB.name], "cat.png");
  assert.equal(photo.properties[LIB.category], "opt-media");
  assert.equal(photo.properties[LIB.scope], "opt-user");
  assert.equal(photo.properties[LIB.access], "opt-private");
  assert.equal(photo.properties[LIB.edited], PHOTO.createdAt);
  assert.equal(records[`media:${NOTES.url}`]?.icon, "📄");
});

test("a media row id gives back its file path; any other id does not", () => {
  assert.equal(mediaRowUrl(`media:${PHOTO.url}`), PHOTO.url);
  assert.equal(mediaRowUrl("media:"), null);
  assert.equal(mediaRowUrl("media:/elsewhere/x.png"), null);
  assert.equal(mediaRowUrl("skill:s1"), null);
});

test("the shipped tabs gain Media, Wikis, Apps, Code and Folders after the existing ones", () => {
  const names = Object.values(libraryViews(true)).map((view) => view.name);
  assert.deepEqual(names.slice(-5), ["Media", "Wikis", "Apps", "Code", "Folders"]);
  assert.equal(names.indexOf("Commands"), names.length - 6);
});
