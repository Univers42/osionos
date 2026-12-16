/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   tree-drop-content.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";
import { dropContent } from "../../src/editor-client/dropContent.ts";
import { keyForFile } from "../../src/editor-client/fileKeys.ts";
import { decodeBase64, encodeBase64 } from "../../src/features/ide/vfs/diskBytes.ts";

const textCap = 64 * 1024;
const imageCap = 512 * 1024;
const png = [137, 80, 78, 71, 13, 10, 26, 10];
const key = (rel: string) => keyForFile({ root: "private-root", rel });
const refused = (reason: string) => ({ kind: "refused", reason });

async function read(data: string | Uint8Array, name = "a.txt", limit = textCap) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  let requested = 0;
  const result = await dropContent({
    async request(op, fields) {
      assert.equal(op, "read");
      const offset = Number(fields.offset);
      const length = Number(fields.length);
      requested += length;
      return { data: encodeBase64(bytes.slice(offset, offset + length)), size: bytes.length };
    },
  }, key("private-dir/" + name));
  assert.ok(requested <= limit + 1);
  assert.doesNotMatch(JSON.stringify(result), /private-root|private-dir/);
  return result;
}

test("UTF-8 including SVG uses the editor language and byte cap", async () => {
  const text = "é".repeat(textCap / 2);
  assert.deepEqual(await read(text, "a.ts"), { kind: "text", fileName: "a.ts", text, language: "typescript" });
  assert.deepEqual(await read(text + "!"), refused("too-large"));
  assert.equal((await read("<svg/>", "a.svg")).kind, "text");
  assert.deepEqual(await read(""), refused("empty"));
  assert.deepEqual(await read("a".repeat(9000) + "\0"), refused("binary"));
  assert.deepEqual(await read(Uint8Array.of(255, 254)), refused("binary"));
});

test("only magic bytes choose an image, even for .txt", async () => {
  for (const [type, header] of Object.entries({
    png, jpeg: [255, 216, 255], gif: Array.from(Buffer.from("GIF89a")), webp: Array.from(Buffer.from("RIFF1234WEBP")),
  })) {
    const bytes = Uint8Array.from(header);
    assert.deepEqual(await read(bytes), { kind: "image", fileName: "a.txt", dataUrl: 'data:image/' + type + ';base64,' + encodeBase64(bytes) });
  }
  const bytes = new Uint8Array(imageCap);
  bytes.set(png);
  bytes[imageCap - 1] = 123;
  const image = await read(bytes, "a.txt", imageCap);
  assert.ok(image.kind === "image");
  assert.deepEqual(decodeBase64(image.dataUrl.split(",")[1]), bytes);
  const larger = new Uint8Array(imageCap + 1);
  larger.set(bytes);
  assert.deepEqual(await read(larger, "a.txt", imageCap), refused("too-large"));
});

test("unknown keys and sensitive paths never reach the host", async () => {
  let calls = 0;
  const client = { async request() { calls++; return {}; } };
  assert.deepEqual(await dropContent(client, "unknown"), refused("unreadable"));
  for (const path of [".ssh/a", ".gnupg/a", ".aws/a", ".kube/a", ".config/gcloud/a", ".docker/config.json",
    "Library/Keychains/a", ".local/share/keyrings/a", ".mozilla/firefox/a", ".config/chromium/a",
    "Library/Application Support/ASAP/a", ".config/osionos/a", ".env", ".env.prod", "id_rsa", "a.pem"]) {
    assert.deepEqual(await dropContent(client, key("folder/" + path)), refused("sensitive"), path);
  }
  for (const path of ["etc/hosts", "private/etc/hosts", "Etc/x"]) {
    assert.deepEqual(await dropContent(client, key(path)), refused("sensitive"), path);
  }
  assert.equal(calls, 0);
});

test("a project's own etc folder is not the system's", async () => {
  let calls = 0;
  const client = { async request() { calls++; return { size: 1, data: "YQ==" }; } };
  assert.equal((await dropContent(client, key("src/etc/app.conf"))).kind, "text");
  assert.equal(calls, 1);
});

test(".omd requires an existing page, never a fallback to raw source", async () => {
  const pageId = "aaaabbbb-1111-2222-3333-444455556666";
  const file = key("page.omd");
  const result = await dropContent({ async request(op) { assert.equal(op, "pageOf"); return { pageId }; } }, file);
  assert.deepEqual(result, { kind: "page", pageId });
  assert.deepEqual(await dropContent({ async request() { return {}; } }, file), refused("unsupported"));
});

test("failed, partial or stalled reads refuse", async (t) => {
  const file = key("a.txt");
  assert.deepEqual(await dropContent({ async request() { throw Error(); } }, file), refused("unreadable"));
  assert.deepEqual(await dropContent({ async request() { return { size: 2, data: "" }; } }, file), refused("unreadable"));
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const result = dropContent({ request: () => new Promise(() => {}) }, file);
  t.mock.timers.tick(10_000);
  assert.deepEqual(await result, refused("timeout"));
});
