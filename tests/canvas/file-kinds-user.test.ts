/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   file-kinds-user.test.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { resolveFileIcon } from "../../src/shared/file-kinds/resolver.ts";
import { overrideLayer } from "../../src/shared/file-kinds/userOverrides.ts";
import { checkSize, importPack } from "../../src/shared/file-kinds/userPacks/importPack.ts";
import { checkedLibrary, empty, receiveLibrary, readLibrary } from "../../src/shared/file-kinds/userPacks/library.ts";
import { readPack, checkKey } from "../../src/shared/file-kinds/userPacks/manifest.ts";

const icon = { kind: "emoji", char: "🌊" } as const;
const icons = new Map([["water", icon]]);
const pack = (data: object) => readPack({
  id: "sample", manifest: JSON.stringify({ manifestVersion: 1, name: "Sample", ...data }),
  icons: new Map([["star.svg", "star"], ["moon.svg", "moon"]]),
});

test("FI-3 overrides take precedence over pack names, with case folding and missing-kind fallback", () => {
  const layer = overrideLayer([
    { match: "name", value: "main.PY", source: "active", icon: "water" },
    { match: "extension", value: ".Py", source: "emoji", icon: "🐙" },
    { match: "folder", value: "SRC", source: "sample", icon: "water" },
    { match: "extension", value: "ts", source: "active", icon: "gone" },
  ], icons, new Map([["sample", icons]]));
  const layers = [layer, pack({ names: { "app.py": "star.svg" }, default: "moon.svg" }).layer];
  assert.deepEqual(resolveFileIcon(layers, "MAIN.py", false, false), icon);
  assert.deepEqual(resolveFileIcon(layers, "app.py", false, false), { kind: "emoji", char: "🐙" });
  assert.deepEqual(resolveFileIcon(layers, "src", true, true), icon);
  assert.deepEqual(resolveFileIcon(layers, "a.ts", false, false), { kind: "image", url: "moon" });
});

test("FI-18 version, unknown fields, missing entries, compound suffix and folder states", () => {
  const { layer, missing } = pack({
    extra: true, extensions: { "d.ts": "star.svg", py: "gone.svg" },
    folders: { SRC: { closed: "star.svg", open: "moon.svg" } }, defaultFolder: { closed: "star.svg" },
  });
  assert.deepEqual([...missing], ["gone.svg"]);
  assert.equal(layer.byExtension?.has("py"), false);
  assert.deepEqual(resolveFileIcon([layer], "a.d.ts", false, false), { kind: "image", url: "star" });
  assert.deepEqual(resolveFileIcon([layer], "src", true, true), { kind: "image", url: "moon" });
  assert.deepEqual(resolveFileIcon([layer], "other", true, true), { kind: "image", url: "star" });
  assert.throws(() => pack({ manifestVersion: 2 }));
  assert.throws(() => pack({ names: [] }));
  assert.throws(() => pack({ extensions: { svg: "../bad.svg" } }));
  for (const key of ["/bad", "a\\b", "C:/bad", ".."]) assert.throws(() => checkKey(key));
});

test("FI-13 and FI-14 reject over-budget selections before parsing and refuse archives", async () => {
  checkSize("ok", 65536, 2000, 8388608);
  assert.throws(() => checkSize("big", 65537, 1, 65537), /big.*64 KiB/);
  assert.throws(() => checkSize("many", 1, 2001, 2001), /2,000/);
  assert.throws(() => checkSize("total", 1, 2000, 8388609), /8 MiB/);
  assert.throws(() => checkedLibrary({ ...empty, packs: Array(21).fill(null) }), /20 packs/);
  await assert.rejects(importPack([new File([], "bad.zip")]), /bad.zip/);
  await assert.rejects(importPack([new File([new Uint8Array(65537)], "big.svg")]), /64 KiB/);
});

test("FI-16 rejects external images and malformed choices without replacing the frame state", () => {
  const before = readLibrary();
  const id = "a".repeat(64);
  const bad = { id, manifest: '{"manifestVersion":1,"name":"bad"}', icons: new Map([["x.svg", "https://invalid.example/"]]) };
  receiveLibrary({ ...empty, active: id, packs: [bad], pack: "emoji", variant: "colour" });
  receiveLibrary({ ...empty, pack: "emoji", variant: "bad" });
  assert.equal(readLibrary(), before);
});
