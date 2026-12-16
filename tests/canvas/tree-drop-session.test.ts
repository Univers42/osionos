/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   tree-drop-session.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";
import { createTreeDrop, treeDropBlock, treeDropEnabled, treeSurface } from "../../src/features/machines/model/treeDrop.ts";

const tree = {};
const overlay = {};
const other = {};
const title = "hello.ts";
const key = "1234567890abcdef";
const line = { pageId: "page", blockId: "target", position: "above" } as const;
const text = { kind: "text", fileName: title, language: "typescript", text: "hello" };
const image = { kind: "image", fileName: title, dataUrl: "data:image/png;base64,iVBORw0KGgo=" };
const page = { kind: "page", pageId: "aaaaaaaa-1111-2222-3333-444455556666" };

test("only desktop non-Windows can mount a drop frame", () => {
  const local = { osionosDesktop: { localFolders: true } };
  assert.ok(treeDropEnabled("Macintosh", local));
  assert.ok(treeDropEnabled("Linux", local));
  assert.equal(treeDropEnabled("Windows NT 10.0", local), false);
  assert.equal(treeDropEnabled("Linux", {}), false);
});

test("only a tree can start and end, only its open session accepts overlay points", () => {
  const s = createTreeDrop();
  assert.equal(s.start(other, tree, key, title), false);
  assert.equal(s.at(overlay, overlay), false);
  assert.equal(s.drop(overlay, overlay, line, 0), null);
  assert.ok(s.start(tree, tree, key, title));
  assert.equal(s.end(other), false);
  assert.equal(s.at(other, overlay), false);
  assert.equal(s.drop(other, overlay, line, 0), null);
  assert.ok(s.at(overlay, overlay));
  assert.ok(s.end(tree));
  assert.equal(s.drop(overlay, overlay, line, 0), null);
  s.start(tree, tree, key, title);
  const first = s.drop(overlay, overlay, line, 0);
  assert.match(first?.id ?? "", /^[A-Za-z0-9_-]{22}$/);
  assert.equal(s.drop(overlay, overlay, line, 0), null);
  s.start(tree, tree, key, title);
  assert.equal(s.drop(overlay, overlay, line, 1), null);
  s.start(other, other, key, title);
  assert.ok(s.drop(overlay, overlay, line, 1));
});

test("a stray report counts only from the overlay of an open drag, and never drops a read in flight", () => {
  const s = createTreeDrop();
  assert.equal(s.at(overlay, overlay), false);
  s.start(tree, tree, key, title);
  assert.equal(s.at(tree, overlay), false);
  assert.equal(s.at(other, overlay), false);
  assert.equal(s.at(overlay, null), false);
  assert.ok(s.at(overlay, overlay));
  const request = s.drop(overlay, overlay, line, 1);
  assert.ok(request);
  assert.equal(s.at(overlay, overlay), false);
  s.cancel();
  const answer = s.content(tree, request.id, text, 2);
  assert.ok(answer && "block" in answer);
});

function dropped() {
  const s = createTreeDrop();
  s.start(tree, tree, key, title);
  const request = s.drop(overlay, overlay, line, 1);
  assert.ok(request);
  return { s, id: request.id };
}

test("request belongs to one source, id and pinned line for less than 10 seconds", () => {
  const { s, id } = dropped();
  assert.equal(s.content(other, id, text, 2), null);
  assert.equal(s.content(tree, "wrong", text, 2), null);
  const answer = s.content(tree, id, text, 10_000);
  assert.ok(answer && "block" in answer);
  assert.deepEqual(answer.line, line);
  assert.equal(s.content(tree, id, text, 10_000), null);
  const late = dropped();
  const expired = late.s.content(tree, late.id, text, 10_001);
  assert.ok(expired && "reason" in expired && expired.reason === "timeout" && !("block" in expired));
});

test("refusal consumes its id without a block", () => {
  const { s, id } = dropped();
  const answer = s.content(tree, id, { kind: "refused", reason: "empty" }, 2);
  assert.ok(answer && "reason" in answer && !("block" in answer));
  assert.equal(s.content(tree, id, text, 3), null);
});

test("parent checks variants, names, UTF-8 bytes, NUL, data URL, signature and decoded size", () => {
  const png = Buffer.alloc(512 * 1024);
  Buffer.from("iVBORw0KGgo=", "base64").copy(png);
  const url = "data:image/png;base64,";
  assert.ok(treeDropBlock(title, { ...image, dataUrl: url + png.toString("base64") }));
  assert.ok(treeDropBlock(title, { ...text, text: "é".repeat(32768) }));
  const invalid = ["http://a", url + "AAAA", url + "%", url + "A", image.dataUrl.replace("png", "jpeg"),
    image.dataUrl.replace("png", "svg"), url + Buffer.concat([png, Buffer.alloc(1)]).toString("base64")];
  for (const result of [{ ...text, kind: "other" }, { ...text, fileName: "other" }, { ...image, fileName: "x/y" },
    { ...text, text: "" }, { ...text, text: "\uD800" }, { ...text, text: "é".repeat(32768) + "a" }, { ...text, text: "a\0b" },
    { ...text, root: "id" }, page, ...invalid.map((dataUrl) => ({ ...image, dataUrl }))]) {
    assert.equal(treeDropBlock(title, result), null);
  }
  assert.equal(treeDropBlock("x/y", { ...text, fileName: "x/y" }), null);
});

test("blocks carry only the base name and content or a page mention", () => {
  for (const [result, expected] of [
    [text, { type: "code", language: text.language, fileName: title, content: text.text }],
    [image, { type: "image", asset: image.dataUrl, content: "" }],
    [page, { type: "paragraph", content: "[[page:" + page.pageId + "]]" }],
  ] as const) {
    const answer = treeDropBlock(result === page ? "a.omd" : title, result);
    assert.ok(answer && "block" in answer);
    assert.deepEqual(JSON.parse(JSON.stringify(answer.block)), { id: answer.block.id, ...expected });
  }
});

test("changed pages and missing targets never fall through to append", () => {
  const block = { id: "target", type: "paragraph", content: "anchor" } as const;
  const inserted = { ...block, id: "inserted" };
  const current = () => [block];
  const commits: string[][] = [];
  const surface = treeSurface("page", current, current, (blocks) => commits.push(blocks.map((b) => b.id)), () => null);
  assert.equal(surface.insert({ ...line, pageId: "other" }, inserted), false);
  assert.equal(surface.insert({ ...line, blockId: "gone" }, inserted), false);
  assert.equal(commits.length, 0);
  assert.ok(surface.insert(line, inserted));
  assert.ok(surface.insert({ ...line, position: "below" }, inserted));
  assert.deepEqual(commits, [["inserted", "target"], ["target", "inserted"]]);
});

test("a page with no block takes the drop as its first block, unless it gained one meanwhile", () => {
  const inserted = { id: "inserted", type: "paragraph", content: "" } as const;
  let blocks: Array<typeof inserted> = [];
  const commits: string[][] = [];
  const surface = treeSurface("page", () => blocks, () => blocks, (next) => commits.push(next.map((b) => b.id)), () => null);
  const first = { pageId: "page", blockId: "", position: "below" } as const;
  assert.ok(surface.isEmpty());
  assert.ok(surface.insert(first, inserted));
  blocks = [{ ...inserted, id: "typed" }];
  assert.equal(surface.isEmpty(), false);
  assert.equal(surface.insert(first, inserted), false);
  assert.deepEqual(commits, [["inserted"]]);
});
