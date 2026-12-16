/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   app-drop.test.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { appDropPayload, carriesAppDrop, dropEffectFor, readAppDrop, type AppDropBridge } from "../../src/features/marketplace/model/appDrop.ts";

const file = (name: string, text: string) => new File([text], name);
const SHORTCUT = "[InternetShortcut]\nURL=https://nas.example:5001/\n";

test("a list of apps takes a dragged file or link, and nothing else", () => {
  assert.deepEqual([carriesAppDrop(["Files"]), carriesAppDrop(["text/plain", "text/uri-list"]), carriesAppDrop(["text/plain"]), carriesAppDrop([])], [true, true, false, false]);
});

test("the payload is the first file, else the link, else the plain text", () => {
  const first = file("a.url", SHORTCUT);
  const data = (values: Record<string, string>) => (format: string) => values[format] ?? "";
  assert.deepEqual(appDropPayload({ types: ["Files"], files: [first, file("b.url", "")], getData: data({}) }), { file: first, text: "" });
  assert.deepEqual(appDropPayload({ types: [], files: [], getData: data({ "text/uri-list": "https://a.example/", "text/plain": "other" }) }), { file: null, text: "https://a.example/" });
  assert.deepEqual(appDropPayload({ types: [], files: [], getData: data({ "text/plain": "https://b.example/" }) }), { file: null, text: "https://b.example/" });
});

test("in a browser the page reads the dropped file itself", async () => {
  assert.deepEqual(await readAppDrop({ file: file("My NAS.url", SHORTCUT), text: "" }, {}), { ok: true, url: "https://nas.example:5001/", name: "My NAS" });
  assert.deepEqual(await readAppDrop({ file: null, text: "https://app.example/x" }, {}), { ok: true, url: "https://app.example/x", name: "app.example" });
  assert.deepEqual(await readAppDrop({ file: file("setup.exe", SHORTCUT), text: "" }, {}), { ok: false, reason: "unsupported" });
  assert.deepEqual(await readAppDrop({ file: file("big.url", "x".repeat(64 * 1024 + 1)), text: "" }, {}), { ok: false, reason: "too_large" });
});

test("on the desktop main reads it, and its answer is checked again before it is believed", async () => {
  const asked: string[] = [];
  const scope = (answer: unknown) => ({ osionosDesktop: { appDrop: { read: async (dropped: File) => { asked.push(dropped.name); if (answer instanceof Error) throw answer; return answer; } } satisfies AppDropBridge } });
  const dropped = { file: file("ignored.exe", "never read here"), text: "" };
  assert.deepEqual(await readAppDrop(dropped, scope({ ok: true, url: "http://192.168.1.20:8123/", name: "Home", extra: "dropped" })), { ok: true, url: "http://192.168.1.20:8123/", name: "Home" });
  assert.deepEqual(await readAppDrop(dropped, scope({ ok: true, url: "http://192.168.1.20:8123/" })), { ok: true, url: "http://192.168.1.20:8123/", name: "192.168.1.20:8123" });
  assert.deepEqual(await readAppDrop(dropped, scope({ ok: true, url: "javascript:alert(1)", name: "x" })), { ok: false, reason: "bad_address" });
  assert.deepEqual(await readAppDrop(dropped, scope({ ok: false, reason: "not_a_link" })), { ok: false, reason: "not_a_link" });
  assert.deepEqual(await readAppDrop(dropped, scope({ ok: false, reason: "<img src=x>" })), { ok: false, reason: "unsupported" });
  assert.deepEqual(await readAppDrop(dropped, scope(null)), { ok: false, reason: "unsupported" });
  assert.deepEqual(await readAppDrop(dropped, scope(new Error("ipc closed"))), { ok: false, reason: "unsupported" });
  assert.equal(asked.length, 7);
});

test("the drop asks for an effect its source offers, so a copy-only source still drops", () => {
  assert.deepEqual(["copy", "copyMove"].map(dropEffectFor), ["copy", "copy"]);
  assert.deepEqual(["link", "copyLink", "linkMove", "all", "uninitialized"].map(dropEffectFor), ["link", "link", "link", "link", "link"]);
});
