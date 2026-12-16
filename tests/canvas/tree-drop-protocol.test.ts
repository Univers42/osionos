/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   tree-drop-protocol.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";
import {
  EDITOR_DRAG_AT, EDITOR_DRAG_DROP, EDITOR_DRAG_END, EDITOR_DRAG_START, EDITOR_DRAG_STRAY, EDITOR_DROP_CONTENT, EDITOR_DROP_READ,
  readAppToEditor, readEditorToApp,
} from "../../src/features/machines/model/editorFrameProtocol.ts";

const key = "1234567890abcdef";
const request = "0123456789abcdefghij-_";
const pageId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const fileName = "notes.ts";

function check(message: object, changes: object[], parse: (value: unknown) => unknown = readEditorToApp) {
  assert.deepEqual(parse(message), message);
  for (const change of [{ type: 1 }, { extra: true }, ...changes]) {
    assert.equal(parse({ ...message, ...change }), null, JSON.stringify(change));
  }
}

test("only exact file start, end and read envelopes cross the boundary", () => {
  const keys = [0, "short", key + "/", key.toUpperCase(), "x".repeat(33)].map((key) => ({ key }));
  const titles = [null, "", "a/b", "a\\b", "x".repeat(256)].map((title) => ({ title }));
  check({ type: EDITOR_DRAG_START, key, title: fileName }, [...keys, ...titles]);
  check({ type: EDITOR_DRAG_END }, [{ key }]);
  check({ type: EDITOR_DRAG_STRAY }, [{ key }, { x: 1 }]);
  check({ type: EDITOR_DROP_READ, key, request }, [...keys, { request: 1 }, { request: request + "=" }], readAppToEditor);
});

test("overlay coordinates are bounded integers", () => {
  for (const type of [EDITOR_DRAG_AT, EDITOR_DRAG_DROP]) {
    const bad = [-1, 16385, NaN, Infinity, 1.1, null, "2"];
    check({ type, x: 0, y: 16384 }, bad.flatMap((n) => [{ x: n }, { y: n }]));
  }
});

test("each content variant rejects foreign fields and malformed values", () => {
  const text = { kind: "text", fileName, text: "hi", language: "typescript" };
  const image = { kind: "image", fileName, dataUrl: "data:image/png;base64,iVBORw0KGgo=" };
  const page = { kind: "page", pageId };
  const refused = { kind: "refused", reason: "empty" };
  const envelope = { type: EDITOR_DROP_CONTENT, request };
  for (const result of [text, image, page, refused]) {
    check({ ...envelope, result }, [{ request: 1 }, { request: request.slice(1) }, { request: "/".repeat(22) },
      { result: null }, { result: { ...result, kind: "other" } }, { result: { ...result, root: "private" } }]);
  }
  for (const result of [{ ...text, text: 5 }, { ...text, language: "../" }, { ...text, fileName: "a/b" },
    { ...image, dataUrl: 1 }, { ...image, fileName: "/etc" }, { ...page, pageId: 1 }, { ...refused, reason: "other" }]) {
    assert.equal(readEditorToApp({ ...envelope, result }), null);
  }
});
